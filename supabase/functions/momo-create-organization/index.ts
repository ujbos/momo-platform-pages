import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const allowedTypes = new Set(["sports", "social", "alumni", "religious", "school", "volunteer", "company", "other"]);
const moduleKeys = ["members","dues","finance","event_expenses","attendance","schedule","polls","tasks","meetings","group_orders","equipment_shops","fishing","hiking","cooking","operation_requests","class_passes","scripture","subgroups","activity_handover","duty_roster","volunteer_hours","study","welcome_guide","member_care","resource_booking","notices","photos","resources","meals","running","riding","golf","tournament","offerings"];

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "로그인이 필요합니다." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ error: "서버 설정이 완료되지 않았습니다." }, 500);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "로그인 정보가 유효하지 않습니다." }, 401);

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const slug = String(body.slug ?? "").trim().toLowerCase();
    const logoUrl = body.logo_url ? String(body.logo_url) : null;
    const organizationType = String(body.organization_type ?? "other");
    const isPublic = body.is_public === true;
    const description = String(body.description ?? "").trim().slice(0,500) || null;
    const region = String(body.region ?? "").trim().slice(0,80) || null;
    if (name.length < 2 || name.length > 120) return json({ error: "모임 이름은 2~120자로 입력해 주세요." }, 400);
    if (!/^[a-z0-9][a-z0-9-]{2,59}$/.test(slug)) return json({ error: "모임 주소 이름이 올바르지 않습니다." }, 400);
    if (!allowedTypes.has(organizationType)) return json({ error: "모임 종류를 다시 선택해 주세요." }, 400);

    const requestedModules = Array.isArray(body.enabled_modules)
      ? body.enabled_modules.filter((key: unknown): key is string => typeof key === "string" && moduleKeys.includes(key))
      : moduleKeys;
    const enabledModules = new Set([...requestedModules, "members"]);

    const { data: organization, error: orgError } = await admin
      .from("organizations")
      .insert({
        name,
        slug,
        logo_url: logoUrl,
        organization_type: organizationType,
        description,
        region,
        is_public: isPublic,
        created_by: authData.user.id,
      })
      .select("id, name, slug, logo_url, organization_type, description, region, is_public, brand_primary_color, brand_accent_color")
      .single();

    if (orgError) {
      const duplicate = orgError.code === "23505";
      return json({ error: duplicate ? "이미 사용 중인 모임 주소입니다." : "모임 생성에 실패했습니다." }, duplicate ? 409 : 400);
    }

    const { error: memberError } = await admin.from("organization_memberships").insert({
      organization_id: organization.id,
      user_id: authData.user.id,
      role: "owner",
      status: "active",
      joined_at: new Date().toISOString(),
    });

    const { error: moduleError } = await admin.from("organization_modules").insert(
      moduleKeys.map((module_key) => ({
        organization_id: organization.id,
        module_key,
        enabled: enabledModules.has(module_key),
        settings: {},
      })),
    );

    if (memberError || moduleError) {
      await admin.from("organizations").delete().eq("id", organization.id);
      return json({ error: "모임 초기 설정에 실패했습니다. 다시 시도해 주세요." }, 500);
    }

    return json({ organization }, 201);
  } catch (error) {
    console.error("momo-create-organization failed:", error);
    return json({ error: "요청을 처리하지 못했습니다." }, 400);
  }
});

export const modulePermissionCatalog = [
  { key: "members", name: "회원관리" },
  { key: "dues", name: "회비관리" },
  { key: "finance", name: "재정관리" },
  { key: "attendance", name: "출석관리" },
  { key: "schedule", name: "일정 및 경기" },
  { key: "notices", name: "공지사항" },
  { key: "photos", name: "사진첩" },
  { key: "resources", name: "자료실" },
  { key: "meals", name: "식사 참석" },
  { key: "tournament", name: "경기 대진표" },
  { key: "custom", name: "사용자 정의 관리항목" }
];

export const modulePermissionActions = [
  { key: "create", label: "등록" },
  { key: "update", label: "수정" },
  { key: "delete", label: "삭제" }
];

/**
 * Existing managers retain legacy access until an explicit permission profile is configured.
 * Once configured, every module/action pair is evaluated independently.
 */
export function hasModulePermission({ role, configured = false, grants = [], moduleKey, action }) {
  if (role === "owner" || role === "admin") return true;
  if (role !== "manager") return false;
  if (!configured) return true;
  const grant = grants.find(item => item.module_key === moduleKey);
  if (!grant) return false;
  return action
    ? grant["can_" + action] === true
    : ["create", "update", "delete"].some(key => grant["can_" + key] === true);
}

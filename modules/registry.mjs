// Trusted built-in module registry.
// Only reviewed handlers bundled with the MOMO application may execute.
export const moduleRegistry = [
  { key:"members", icon:"👥", name:"회원관리", description:"회원 명단과 회원등급 관리", category:"모임 기본", version:"1.0.0", publisher:"momo_core", entry:"members", permissions:["organization.read","members.read","members.manage"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"dues", icon:"💳", name:"회비관리", description:"연납·월납 납부 현황", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"dues", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"finance", icon:"📊", name:"재정관리", description:"수입·지출 및 결산", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"finance", permissions:["organization.read","finance.read","finance.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"event_expenses", icon:"🧾", name:"행사비 정산", description:"행사비 균등 분담, 입금 확인과 엑셀 다운로드", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"event_expenses", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["행사비 분담과 입금 확인을 지원합니다."] },
  { key:"attendance", icon:"☑️", name:"출석관리", description:"행사별 참석 현황과 통계", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"attendance", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"schedule", icon:"📅", name:"일정 및 경기", description:"모임 일정과 경기 관리", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"schedule", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"polls", icon:"🗳️", name:"투표·설문", description:"회원 투표, 의견 설문, 행사 참석 조사", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"polls", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["선택형 투표, 주관식 설문, 기존 일정의 참석 조사를 지원합니다."] },
  { key:"tasks", icon:"📋", name:"할 일·담당자", description:"모임 준비와 역할 분담, 진행 상황 확인", category:"모임 기본", version:"1.0.0", publisher:"momo_core", entry:"tasks", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["할 일 등록, 담당 지정, 자원 신청과 완료를 지원합니다."] },
  { key:"meetings", icon:"📝", name:"총회·회의록", description:"회의 안건, 의결 결과, 후속 조치 기록", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"meetings", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["회의록과 관련 투표·할 일 연결을 지원합니다."] },
  { key:"group_orders", icon:"🛍️", name:"공동구매·단체 주문", description:"사이즈·수량 신청, 마감과 주문 수량 엑셀", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"group_orders", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["옵션별 주문 신청과 수량 집계를 지원합니다."] },
  {"key":"duty_roster","icon":"📆","name":"봉사 당번표","description":"날짜별 봉사 역할과 담당자 배정","category":"모임 기본","releaseNotes":["날짜별 당번 배정과 내 당번 보기를 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"duty_roster","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"volunteer_hours","icon":"🤝","name":"봉사활동 시간기록","description":"봉사시간 제출·승인과 연간 누적 시간","category":"자료·기록","releaseNotes":["개인 제출, 관리자 검토와 연간 집계를 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"volunteer_hours","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"study","icon":"📖","name":"독서·스터디","description":"회차별 읽을 자료, 토론 질문과 개인 진도","category":"활동·스포츠","releaseNotes":["회차별 자료 공유와 개인 진도 기록을 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"study","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  { key:"notices", icon:"📢", name:"공지사항", description:"모임 공지와 안내", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"notices", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"photos", icon:"📷", name:"사진첩", description:"사진 업로드와 공유", category:"자료·기록", version:"1.0.0", publisher:"momo_core", entry:"photos", permissions:["organization.read","files.read","files.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"resources", icon:"📚", name:"자료실", description:"규정과 각종 자료", category:"자료·기록", version:"1.0.0", publisher:"momo_core", entry:"resources", permissions:["organization.read","files.read","files.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"meals", icon:"🍚", name:"식사 참석", description:"식사 참석 인원 확인", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"meals", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"running", icon:"🏃", name:"조깅·러닝", description:"거리·시간 기록, 평균 페이스와 월별 누적 거리", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"running", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["개인 러닝 기록과 모임 월별 집계를 지원합니다."] },
  { key:"riding", icon:"🚲", name:"라이딩", description:"자전거·오토바이 라이딩 기록과 월별 집계", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"riding", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["자전거와 오토바이 기록, 코스, 평균 속도와 월별 누적 거리를 지원합니다."] },
  { key:"golf", icon:"⛳", name:"골프 라운드", description:"골프장, 조 편성, 티오프 시간과 총타수 순위", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"golf", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["9홀·18홀 라운드 일정, 조 편성과 총타수 집계를 지원합니다."] },
  { key:"tournament", icon:"🏆", name:"경기 대진표", description:"테니스·배드민턴·탁구 대진과 경기 결과", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"tournament", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"offerings", icon:"🙏", name:"헌금관리", description:"십일조·주일헌금 등 종류별 납입 관리", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"offerings", permissions:["organization.read","sensitive_records.read","sensitive_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] }
];

export const moduleInfo = Object.fromEntries(
  moduleRegistry.map(module => [module.key, [module.icon, module.name, module.description]])
);

export const moduleCategories = Object.fromEntries(
  moduleRegistry.map(module => [module.key, module.category])
);

export function getModuleByKey(key) {
  return moduleRegistry.find(module => module.key === key) || null;
}

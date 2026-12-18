// turtle-library.pages.dev 주소. 들어온 요청을 그대로 본 앱(Worker "turtle-library")에 넘긴다.
// 서비스 바인딩(APP)으로 넘기므로 주소가 바뀌지 않는다: 쿠키, 초대 링크, CSRF 검사 모두 이 주소 기준이다.
// 바인딩은 Pages 프로젝트 설정에 있다 (deployment_configs.*.services.APP → turtle-library).
export default {
  fetch: (req, env) => env.APP.fetch(req),
}

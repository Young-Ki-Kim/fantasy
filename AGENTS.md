# 판타지 RPG — Codex 프로젝트 지침

## 문서
- docs/GDD.md는 확정 게임 규칙의 권위 있는 원본. 최신 사용자의 변경을 우선.
- docs/SDD.md, DATA_SCHEMA.md, GAME_DATA.md, UI_SPEC.md, TEST_PLAN.md, BALANCE.md, ROADMAP.md를 읽고 작업.
- 초기 콘텐츠와 밸런스는 별도 JSON. 규칙 변경 또는 밸런스 수정을 임의로 하지 않는다.

## 규칙
- LV와 강화 게임 상한 없음. 물리 근접, 1:1, AP 40+3D20 공통, 행동 후 AP 0.
- 명중 자연1 실패/20 치명타, 레벨차 trunc(/2), 피해 주사위 2배, DR 산술 및 최소1.
- 지역별 보정 + 등급 보정만 LV 조정. 층별 상위 등급 확률, 개체 편차 없음.
- 전투 명령/행동 큐/보상/저장/RNG 원자적 처리. 버그 수정 시 테스트 추가.
- UI나 렌더링에서 전투 난수/밸런스 로직 금지.
- 장비, 지역, 몬스터, 저장 구조 변경은 데이터/테스트 수정과 함께 처리.
- 독자 명칭 및 이미지 사용, 기존 게임 원본 리소스를 복제하지 않는다.

## 검증
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e

npm run balance는 시뮬레이션 자료를 갱신한다. 완료한 검사만 성공으로 보고. PR에서 변경 사항과 미검증/제약을 명시.
사용자 결정에 따라 이 저장소와 게임은 공개 배포할 수 있다. main의 CI 통과 결과만 GitHub Pages에 배포한다. 비공개로 전환된 저장소에서는 새 공개 배포를 실행하지 않는다. 자격 증명은 소스/브라우저 번들에 넣지 않는다.

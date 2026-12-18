# 새벽섬 연대기 — 판타지 RPG v0.1.0

텍스트 중심, 터치 8방향 이동, AP 주사위 기반 싱글플레이 RPG. 설계 및 구현 학습용으로 독자 콘텐츠와 스프라이트를 제작했다.

## 실행
Node.js 22 이상 권장.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

표시된 localhost URL을 브라우저에서 연다. 빌드 결과로 실행:
```sh
npm run build
npm run preview -- --host 127.0.0.1
```

동봉된 dist가 있다면 Python 3만으로도 실행 가능:
```sh
cd dist
python -m http.server 8080 --bind 127.0.0.1
```
브라우저에서 http://127.0.0.1:8080/ 을 연다. 파일 더블클릭(file://)은 모듈/IndexedDB 때문에 권장하지 않는다.

## 플레이
- 신규 캐릭터 생성 → 새벽섬 마을 → 북쪽 새벽섬 초원
- 3×3 인접 칸으로 이동하면 몬스터 전투, 상자 개봉, 포탈 등록, 지역/층 이동
- 전투는 공격 1/3/5회, 수동 물약, 귀환 주문서. 물약·귀환은 AP 행동.
- 가방에서 착용/강화/비교, 마을에서 거래. 지역/층 재진입 시 새 맵.
- 현재 브라우저에 행동 단위 자동 저장한다. 설정에서 수동 저장·JSON 백업. 다른 브라우저/주소로 이동 전 백업.

## 코드와 문서
docs/GDD.md, SDD.md, DATA_SCHEMA.md, GAME_DATA.md, UI_SPEC.md, BALANCE.md, TEST_PLAN.md, ROADMAP.md.
데이터는 src/data/balance.json, content.json. 독자 스프라이트는 public/assets/sprites.

## 검증
```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run balance
```

## GitHub 연결 및 배포 (비공개 우선)
1. GitHub에서 새 **Private** 저장소를 만들거나 기존 비공개 프로젝트를 지정한다.
2. 압축을 풀어 프로젝트 루트에서 git init/add/commit 후 원하는 저장소에 push한다. node_modules 제외.
3. GitHub Actions CI는 테스트 및 빌드를 실행한다.
4. GitHub Pages는 저장소가 Private이어도 사이트 접근 권한이 별도로 확인되어야 한다. 자신의 조직·플랜·설정에서 사이트 비공개 접근 기능이 제공되는지 공식 문서 및 Pages 설정에서 확인한다.
5. 비공개 접근을 보장하지 못하면 Pages 공개 배포하지 않는다. 로컬에서 실행한다.
6. 사이트 접근 제한을 확인한 경우에만 Pages Source를 GitHub Actions로 설정하고 Deploy workflow를 수동 실행한다. 인풋에 비공개 접근을 직접 확인했다는 값을 선택한다.

실제 GitHub push 또는 Pages 공개 배포는 이 로컬 산출물 생성 과정에서 실행하지 않았다.

## 현재 제한
초기 콘텐츠와 밸런스 값은 시뮬레이션/플레이테스트 전후 조정 대상. 30시간 목표는 검증되지 않았다. 초기 버전은 근접 물리/싱글플레이만 지원. 저장은 기기 및 origin 별로 유지된다. 거대한 정수의 물리적 표현 한계가 있다.

Windows에서는 Python 3가 설치되어 있으면 압축 해제 후 `start-game.bat`을 더블클릭하고 안내된 주소로 접속할 수 있다. macOS/Linux에서는 `./start-game.sh` 실행.

## 현재 저장소의 비공개 정책
개인 소유 Private 저장소에서는 Pages 사이트 자체를 비공개로 게시할 수 없으므로, Pages workflow를 `docs/deployment/pages.yml.example`에 비활성 템플릿으로 보관한다. CI는 공개 사이트를 만들지 않으며 비공개 저장소의 Actions 빌드 아티팩트만 생성한다. Codex Cloud 설정은 `docs/CODEX_CLOUD.md` 참조. Git 저장소에는 소스만 커밋하며 dist는 CI에서 재생성한다.

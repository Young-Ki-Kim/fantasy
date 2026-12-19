# SDD — 판타지 RPG 시스템 상세 설계서
버전 1.0 · 구현 기준 0.1.0 · 기준 GDD 1.0.0

## 1. 목적 및 규칙 우선순위

2026-12-19 개편 후 GDD v2가 권위 있는 계약이다. 아래 기존 AP/AC/DR 및 v1 데이터 모델 참조는 이전 설계로 간주한다.

GDD의 최신 확정 규칙을 실제 코드의 상태 구조, 모듈, 처리 순서 및 오류 정책으로 구현한다. GDD와 충돌하면 GDD 우선이며 밸런스 값은 JSON에서 관리한다. 이 문서는 구현 가능한 첫 릴리즈의 구조를 정의한다. 이 문서의 구현 세부(난수 알고리즘, 저장 리비전, 초기 콘텐츠 가칭, 정수 처리)는 별도 게임 규칙을 추가하기 위한 것이 아니다.

## 2. 기술 아키텍처

- TypeScript strict, React, Vite, Zustand, CSS, JSON, IndexedDB.
- UI는 상태 조회 및 명령 전송. 주사위, 피해, 드롭, 상태 전이는 엔진으로 집중한다.
- 서버 없음. 네트워크 요청 없이 빌드한 정적 파일로 실행.
- 파일 구조:
  
```text
src/
  data/balance.json              규칙 변수
  data/content.json              초기 콘텐츠
  data/catalog.ts                JSON 로더 및 타입 경계
  engine/types.ts                공통 모델
  engine/dice.ts                 난수·주사위·독립 확률
  engine/stats.ts                파생 능력치, EXP, 강화 확률
  engine/map.ts                  지역 진입, 격자·몬스터 생성, 시야
  engine/game.ts                 명령 처리, 전투, 보상, 교체, 구매
  storage/save.ts                IndexedDB, JSON 및 검증
  storage/store.ts               Zustand 실행 및 저장 조정
  main.tsx                       화면 및 입력
  style.css                      반응형 스타일
public/assets/sprites/            독자 스프라이트
scripts/balance.ts                 정량 검증
tests/                           Vitest, Playwright
```

작은 초기 프로젝트이므로 GDD의 논리 모듈 중 전투/턴/성장/인벤토리/경제는 `game.ts` 내부 독립 함수로 시작한다. 로직이 커지면 역할별 파일로 분리하되 입력·출력 계약은 변경하지 않는다.

```mermaid
flowchart TD
  UI[React 화면] --> ST[Zustand command dispatcher]
  ST --> EN[Game engine]
  EN --> TURN[Turn 및 Combat]
  EN --> MP[Map Engine]
  EN --> EQ[Equipment/Inventory/Loot/Shop]
  TURN --> DS[Dice 및 Stat]
  MP --> DS
  EQ --> DS
  DS --> CFG[JSON config 및 definitions]
  ST --> SAVE[IndexedDB repository]
  SAVE --> VALID[JSON 검증]
  ST --> UI
```

### 2.1 설계 경계 및 의존성
| 논리 시스템 | 실제 책임 | 금지 |
|---|---|---|
| Dice | 상태 기반 난수, 1부터 n까지의 범위, nDs 합 | UI에서 무작위 공격 계산 |
| Stat | HP, 경험치 요구량, ATK/DEF/HIT/DODGE 합산 | 상태 변경 |
| Turn | 선제 공격·선공·교대·라운드·보조 행동 상태 | UI에서 전투 순서 변경 |
| Combat | 명중·치명타·피해·HP·전투 결말 | UI 메서드 직접 호출 |
| Map/Region | 연결, 맵 생성, 이동, 시야 | 활성 맵 외 과거 맵 유지 |
| Monster | 정의/인스턴스, grade/unique 판정 | 플레이어 레벨 스케일링 |
| Equipment | 장비 참조 및 추가 옵션 | 착용 중 아이템 중복 생성 |
| Enhancement | 골드 검증·소모·독립 성공 판정 | 별도 재료 |
| Loot | 보상 자동 지급, 드롭 테이블 합산 | 이중 승리 지급 |
| Inventory/Shop | 스택·개별 장비·골드 원자적 이동 | 골드 부족 구매 |
| Save | 검증, 리비전, 복원 | RNG 재굴림, 맵 재생성 |
| UI | 명령, 가시 정보, 피드백 | 비즈니스 수치 수정 |

## 3. 데이터 모델

자세한 필드는 DATA_SCHEMA를 참고한다. 정의와 인스턴스, 영속 상태와 화면 상태를 분리한다.

| 타입 | 책임 |
|---|---|
| ItemDef / MobDef / Region | 불변 콘텐츠 데이터 |
| Gear | ID·아이템 정의·강화·HIT/HP 옵션·획득경로·잠금 |
| Game | 슬롯 ID, 플레이어 상태, 현재 지역/층, 인벤토리, 맵, 전투, 포탈, 설정, 난수 |
| MapState | 생성 serial, 크기, 고정 길이 셀 배열, 플레이어 좌표, 조사한 셀 스냅샷, 실제 방문 좌표 |
| Cell | null 또는 타입별 판별 유니언; EXIT는 이동 표식 |
| Mob | 고유 ID, def, grade, lv, hp, unique |
| Battle | turn, round, initiative(nullable), potionUsed, target, command, stats |
| Command | 판별 유니언: 이동, 공격, 단계 처리, 소비, 장비, 강화, 거래 등 |
| Result | 다음 Game 및 Log 목록 |

Stat은 저장하지 않고 source로 재계산한다. HP는 현재값만 저장. Map Cell 좌표는 row-major 배열 인덱스로 식별하고 플레이어는 별도 좌표다. 장비 ID와 Monster ID는 게임 내부 serial에서 발급하고 슬롯 ID는 UUID. 서로 다른 슬롯 간 공유 데이터 없음.

## 4. 명령 및 상태 전이

### 4.1 상태
| 현재 상태 | 허용 명령 | 결과 |
|---|---|---|
| 캐릭터 선택 | 생성, 열기, 삭제, JSON 복원 | 활성 슬롯 |
| 마을 | 출구, 구매/판매, 소비, 장비, 강화 | 마을 유지 또는 새 맵 |
| 필드/던전 | 인접 이동, 소비, 장비, 강화, 귀환 | 이동/상자/전투/새 지역 |
| 전투 대기 | 공격, 귀환, 물약, 상세 로그 설정 | 공격/귀환 예약 또는 즉시 물약 1회 |
| 전투 행동 진행 | 내부 step, 로그 설정 | 완료/중단/사망/승리/귀환 |
| 읽기 전용 오버레이 | 캐릭터 정보, 지도, 설정, 검색 | 게임 진행 없음 |

비전투 UI의 잘못된 입력도 엔진에서 검증한다. 화면의 버튼 비활성화는 보조 기능이다. 오류는 기존 상태와 난수 상태를 그대로 유지한다.

### 4.2 원자적 행동 처리

```text
dispatch(old, command):
    draft = clone(old)
    validate context + command
    engine executes mutation only on draft
    collect logs
    draft.revision = old.revision + 1
    return draft, logs

store.act(command):
    block concurrent dispatch
    next = dispatch(old, command)
    commit IndexedDB transaction with expected old revision
    publish next and logs only after successful commit
    on error: old UI/state retained, show message
```

IndexedDB transaction 중 같은 슬롯의 현재 revision을 비교한다. 다른 탭에서 변경되면 저장을 중단하고 다시 열도록 한다. 완료된 행동과 RNG는 함께 저장된다. 성공한 보상·아이템 소모가 새로고침 후 재실행되지 않도록 승리 및 전투 종료도 동일 업데이트로 처리한다. 명령당 1회 revision 증가.

## 5. 난수 및 수치 처리

- 단일 슬롯 난수 상태 32-bit nonzero xorshift32 사용. 신규 슬롯은 브라우저 crypto로 시드, 테스트는 지정 시드.
- `next`는 1..2^32−1 상태를 생성한다. `integer(n)`은 값에서 1을 감산하여 0..2^32−2로 변환한 후 나머지 편향을 없애는 rejection sampling을 적용한다.
- `rolls([n,s])`는 n개의 독립 draw 결과를 반환, `roll`은 합산. `chance(bps)`는 1..10000 ≤ bps, 10000은 100%.
- 보상 및 생성 데이터의 확률은 정수 basis point로 표현(1% = 100). 등급은 명시된 2D10 값으로 판정.
- UI 렌더링, 정보 비교, 검색과 지도 열람은 RNG를 호출하지 않는다.
- 저장본에 난수 상태를 포함한다. 실패한 draft는 폐기되므로 난수도 되돌아간다.
- 게임 상한은 두지 않되 JS Number 안전 정수 범위를 기술적 제약으로 사용. 수치가 지원 한계에 이르면 명시적 오류로 작업 중단. EXP 요구량은 정수 제곱근 `isqrt(10000 × LV³)`을 BigInt 중간값으로 계산하여 정확한 내림을 수행한다. 강화는 무기 ATK 또는 방어구 DEF에 단계당 +1을 적용한다.
- 수치 표현 한계·거대 저장본과 긴 계산은 향후 정밀도 및 성능 테스트를 진행한다.

## 6–7. 능력치 및 교대 전투 계약 (2026-12-19, v2)

- 초기 LV 1, STR 1, DEX 1, AGI 1, CON 10, HP 10, ATK 2, DEF 0, HIT 1, DODGE 1, 골드 0.
- LV 상승마다 STR/DEX/AGI/CON 각 +1, 자유 분배 +1점. 능력치 화면에서 점수를 배정한다. 레벨업 시 HP 전량 회복, 기존 경험치 이월 및 사망 규칙 유지.
- ATK = STR + 무기 기본 ATK + 강화, HIT = DEX + 무기 보조 HIT, DODGE = AGI, DEF = 방어구 기본 DEF + 강화 합, 최대 HP = CON + 방어구 보조 HP 합.
- 몬스터도 동일한 기본 능력치 성장, LV마다 자유 분배 1점 자동 배정. 공격/명중/회피/체력형은 특화 40%, 다른 세 능력치 각 20%; 균형형은 각 25%. 누적 가중치의 내림 후 나머지가 큰 순서로 남은 점수 분배(동률 STR/DEX/AGI/CON 순). 몬스터는 장비 없이 ATK=STR, DEF=0. 등급과 지역 LV 보정 유지.
- 선공 몬스터는 전투 시작 양측 1D20, 동점은 양측 재굴림. 비선공 몬스터(들토끼·푸른 나방·가시쥐)는 플레이어가 선제 공격 1회 후 생존한 경우에만 같은 선공 판정을 진행한다. 높은 쪽 선공, 이후 한 행동씩 교대. 정규 라운드는 선공과 후공 양측 공격을 마친 후 1씩 증가한다. AP 및 레벨차 명중/피해 보정 폐기. 물약은 플레이어 차례에 최대 1회 즉시 회복하고 턴·라운드를 유지하는 보조 행동. 사용 상태를 저장하고 다음 플레이어 차례에 초기화. 공격/귀환 예약 중 및 몬스터 차례에는 사용 불가. 기존 예약 물약을 step으로 실행하는 경우에도 차례 유지. HP와 소비 수량, 전투 회복 통계 및 RNG는 원자적으로 갱신. 귀환은 플레이어 턴에 사용.
- D안 명중률 = clamp(round(100 × 1.5 × HIT / (1.5 × HIT + DODGE)), 5, 95)%; 1D100 이하 명중. 같은 명중 D100의 1~5는 치명타(전체 시도 중 5%). 일반 피해 max(1, ATK − DEF), 치명타 max(1, 2 × ATK − DEF).
- 단일 무기(검) 기본 ATK 1, 방어구 5부위(상의, 하의, 투구, 장갑, 신발) 기본 DEF 0. 신규 캐릭터 전 부위 +0 기본 장비 자동 장착. 방패 삭제.
- 무기 드롭 HIT, 방어구 드롭 HP 보조 옵션 = 1D(드롭 몬스터 LV) − 1. 시작 장비 옵션 0. 장비는 몬스터 드롭 중심. 보물상자 옵션은 지역 보정 +1 레벨을 적용.
- 강화 주문서 삭제. 모든 종류 목표 단계의 성공률 = max(10, 100 − 10 × floor((목표 단계−1)/3))%. 매 시도 고정 100G 차감. 성공 무기 ATK +1, 방어구 DEF +1. 실패는 골드만 소비, 장비/옵션/단계 유지, 상한 없음.
- 목표 +1~3 100%, +4~6 90%, +7~9 80%, +10~12 70%, +13~15 60%, +16~18 50%, +19~21 40%, +22~24 30%, +25~27 20%, +28 이상 10%.
- HP 회복 물약 단일 종류: max(1, floor(MaxHP × (10 + 1D20)/100)), 최대 HP 초과 없이 회복 (11~30%, 평균 20.5% 이전에 내림 적용). 귀환 주문서 유지. 모든 마을 잡화상에서 물약 50G, 귀환 100G 판매. 시작 물약 10개, 귀환 3개.
- 맵, 지역, 등급, 경험치, 골드, 방문 기록, 5×5 관찰/8방향 이동, 전투 결과 및 레벨업 팝업 유지. 모바일 페이지 스크롤 방지 유지.

## 8. 월드 및 맵 생성

### 8.1 정의와 좌표
- Region ID 그래프: 북/동/남/서 상호 링크. 대각선은 엔진만 지원.
- 필드 30×30, 던전 각 20×20. 마을 map=null.
- dungeon floor 1..spawns.length. field/town floor=0.
- 인덱스 = y×width+x. 빈 칸 null. EXIT/STAIRS/PORTAL/NPC/CHEST/MONSTER 중 최대 하나.
- 포탈 키 `regionId:floor`로 영속 저장. 좌표는 새 맵마다 바뀐다.
- map.id는 생성 시 serial 증가. 이동/로드 중 맵 ID는 유지한다.

### 8.2 생성 절차
1. 지역 유형과 floor 검사.
2. 빈 배열 생성.
3. 연결 출구 방향대로 가장자리 빈 칸 선택. 모서리는 대각선 전용.
4. 층별 계단: B1F 외부 출구/하행, 중간 상·하행, 최하층 상행.
5. 포탈 한 개 배치. 초기 NPC 미배치.
6. 반대 출구/연결 계단/등록 포탈로 시작 좌표 확보.
7. start 및 예약 칸 제외, 빈 칸마다 독립 3D10=30(필드), 2D10=20(던전) 상자.
8. 남은 칸마다 1D20>8 몬스터 판정.
9. 등장 종류 균등 선택, gradeFrom(2D10,floor), 필요 시 unique 판정, 최종 능력치. 같은 종류/지역/등급 고정.
10. 주변 시야(5×5, 반경 2) 갱신. 시작 칸의 상호작용은 발생시키지 않는다.

배치 순서와 RNG 소비 순서를 고정하여 동일 seed에서 재현 가능. 지역/계단/귀환 접속 시 항상 새 맵, 기존 상태 폐기. 저장 복원은 맵 생성 호출 금지.

### 8.3 이동
dx/dy는 8방향(-1~1), 중앙/범위 외 이동 거부. 실제 좌표 갱신 직후 해당 셀의 이벤트 처리. 지형/충돌 없음. 몬스터 추적 없음. EXIT는 인접 지역, STAIRS는 같은 던전 내 층, PORTAL 등록만, CHEST 골드 및 드롭, MONSTER 전투. 지도 전체는 현재 시야가 아닌 마지막 확인한 셀 스냅샷으로 그린다. `VIEW_RADIUS=2`를 UI와 `reveal`에서 공유하며, 반경 2 이내의 유효 셀만 seen에 복사한다. visited에는 현재 도달 좌표 인덱스만 중복 없이 기록하며 맵 재생성 시 초기화한다. 전체 지도는 seen과 visited, 현재 위치 및 시야 윤곽선을 시각화하고 카메라 조작을 UI 로컬 상태로 유지한다. DELTA의 인접 8방향만 이동 명령을 제공하고 바깥 16칸은 관찰 전용으로 렌더링한다.

## 9. 아이템 및 경제
품목, 옵션, 강화 비용과 성공률은 GDD 최신 규칙에 따른다. 모든 행동은 복제된 DTO에서 난수와 골드/아이템을 처리하고 성공한 결과만 한 번 저장한다.

## 10. 저장 상세
Game v2: allocation(4종), points, Gear.hit/ hp, Battle.turn/round/initiative/potionUsed/command. 기존 v2 저장은 선공 결과와 차례를 보존하고 마지막 플레이어 행동이 회복이면 물약 사용 여부를 복원; 몬스터 선공 시 기존 라운드 오차를 보정. 지급된 보조 행동 또는 선제 공격 중복 없이 재개. v1 기존 슬롯을 열 때 호환 변환: 검 및 상의 통합, 방패 제거, 물약 통합, 강화 주문서는 기존 판매가로 골드 환산, 레벨 유지 및 미분배 점수 LV−1 부여. 이전 AP 전투는 대기 차례로 변환하고 미확정 행동 취소. 새 최대 HP에 맞춰 현재 HP 제한. 기존 DB 위치 및 revision 유지.

## 11. 오류, 트랜잭션 및 UI 동기화

| 오류 | 처리 |
|---|---|
| 잘못된 이동 / 종류 / 대상 | 상태 변경 없음 및 안내 |
| 중복 명령 / 저장 중 입력 | 잠금, 동시에 실행되지 않음 |
| 골드/주문서 부족 | 원자 명령 취소 |
| 전투 중 장비/강화/판매 | 엔진 거부 |
| 유효하지 않은 저장 | 읽기/복원 거부; 기존 슬롯 유지 |
| 참조 불일치 / 다른 탭 | CAS 저장 거부, 다시 열기 안내 |
| 수치 안전 범위 초과 | 계산 오류, 이전 상태 보존 |
| 스프라이트 누락 | 객체 기호 표시 |

고정된 GDD 요구와 구현에서 별도 구체화한 항목의 차이를 릴리즈 기록에 명시한다. 신규 콘텐츠 수치는 초기 데이터이며 플레이테스트로 평가할 대상이다.

## 12. 테스트 / 운영

- Vitest: 실제 엔진 함수, 모든 2D10 조합, 전투 큐, 장비/강화, map 및 포탈, 복원.
- Playwright: 세로 모바일, 최초 시작, 지도, 페이지 reload 후 지속, 브라우저 흐름.
- 스크립트 balance: 같은 combat 수식과 교대 동작을 활용한 시드 비교. 행동 횟수를 실제 초로 가정하지 않는다.
- 빌드: `npm ci && npm test && npm run build`, `npm run preview`.
- GitHub CI에서 의존성 설치/빌드/테스트 실행; Pages 배포는 명시적으로 비공개 접근을 확인 후 수동 실행. 현재 최종 접근 제한은 검증되지 않았으므로 배포 미실행.
- 장기 개선은 ROADMAP과 TEST_PLAN의 잔여 항목 참고.

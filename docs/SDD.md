# SDD — 판타지 RPG 시스템 상세 설계서
버전 1.0 · 구현 기준 0.1.0 · 기준 GDD 1.0.0

## 1. 목적 및 규칙 우선순위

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

작은 초기 프로젝트이므로 GDD의 논리 모듈 중 전투/AP/성장/인벤토리/경제는 `game.ts` 내부 독립 함수로 시작한다. 로직이 커지면 역할별 파일로 분리하되 입력·출력 계약은 변경하지 않는다.

```mermaid
flowchart TD
  UI[React 화면] --> ST[Zustand command dispatcher]
  ST --> EN[Game engine]
  EN --> AP[AP 및 Combat]
  EN --> MP[Map Engine]
  EN --> EQ[Equipment/Inventory/Loot/Shop]
  AP --> DS[Dice 및 Stat]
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
| Stat | 레벨 HP, 경험치 요구량, AC/DR/AP 합산 | 상태 변경 |
| AP | 전투별 기준치와 현재 Tick 큐 | 실제 시간에 의한 자동 누적 |
| Combat | 명중·치명타·피해·HP·전투 결말 | UI 메서드 직접 호출 |
| Map/Region | 연결, 맵 생성, 이동, 시야 | 활성 맵 외 과거 맵 유지 |
| Monster | 정의/인스턴스, grade/unique 판정 | 플레이어 레벨 스케일링 |
| Equipment | 장비 참조 및 추가 옵션 | 착용 중 아이템 중복 생성 |
| Enhancement | 주문서 검증·소모·독립 성공 판정 | 별도 비용 |
| Loot | 보상 자동 지급, 드롭 테이블 합산 | 이중 승리 지급 |
| Inventory/Shop | 스택·개별 장비·골드 원자적 이동 | 골드 부족 구매 |
| Save | 검증, 리비전, 복원 | RNG 재굴림, 맵 재생성 |
| UI | 명령, 가시 정보, 피드백 | 비즈니스 수치 수정 |

## 3. 데이터 모델

자세한 필드는 DATA_SCHEMA를 참고한다. 정의와 인스턴스, 영속 상태와 화면 상태를 분리한다.

| 타입 | 책임 |
|---|---|
| ItemDef / MobDef / Region | 불변 콘텐츠 데이터 |
| Gear | ID·아이템 정의·강화·STR/AP 옵션·획득경로·잠금 |
| Game | 슬롯 ID, 플레이어 상태, 현재 지역/층, 인벤토리, 맵, 전투, 포탈, 설정, 난수 |
| MapState | 생성 serial, 크기, 고정 길이 셀 배열, 플레이어 좌표, 조사한 셀 스냅샷, 실제 방문 좌표 |
| Cell | null 또는 타입별 판별 유니언; EXIT는 이동 표식 |
| Mob | 고유 ID, def, grade, lv, hp, unique |
| Battle | threshold, tick, pAP, mAP, queue, first, target, command |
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
| 전투 대기 | 공격, 귀환, 물약, 상세 로그 설정 | 명령 예약 |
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
- 게임 상한은 두지 않되 JS Number 안전 정수 범위를 기술적 제약으로 사용. 수치가 지원 한계에 이르면 명시적 오류로 작업 중단. EXP 요구량은 정수 제곱근 `isqrt(10000 × LV³)`을 BigInt 중간값으로 계산하여 정확한 내림을 수행한다. 강화 DR은 1/4 단위 정수 계수(4,5,6,8)를 적용한다.
- 수치 표현 한계·거대 저장본과 긴 계산은 향후 정밀도 및 성능 테스트를 진행한다.

## 6. 능력치 엔진 계약
| 함수 | 입력 | 출력 |
|---|---|---|
| playerStats | Game | Stats |
| monsterStats | Mob | Stats |
| maxHP | lv, con | 정수 |
| requiredEXP | lv | 정수 |
| hitBonus | attackerLV, defenderLV | trunc(delta/2) |
| hitChance | attackerLV, defenderLV, AC | 명중 확률 % |
| levelDamage | lv | floor(lv/5) |
| armorDR | Gear | 기본 DR + floor(enh×계수) |
| enhancementChance | 현재 강화, 무기 여부 | 성공률 % |

핵심 수치식은 GDD §3, §5, §6, §7, §8 참조. STR과 공격 주사위를 구분하고 HIT 능력치 자체는 생성하지 않는다. 파생 AC=8+상의+방패, DR=각 유형 DR의 합, AP=기본/유형/무기 추가 옵션 합으로 일원화. 무기 미착용은 1D2.

## 7. AP 및 전투 상세

### 7.1 전투 생성
- move로 몬스터 타일 진입 → 대상 인덱스 고정 및 threshold = 40+3D20.
- 선공: 양측 AP0, queue 빈 배열. 비선공: 플레이어 AP threshold 및 queue=[player], 몬스터 AP0, first=true.
- 자동 AP 누적 및 몬스터 행동을 시작하며, 플레이어가 큐의 첫 개체일 때만 명령 대기. 비선공 첫 행동은 공격 또는 물약을 선택할 수 있으며 귀환은 첫 행동에 제한한다.
- 현재 몬스터 HP는 map 셀에 단일 저장한다. 전투 상태는 해당 셀 참조만 저장하며 HP 중복 저장하지 않는다.

### 7.2 AP step
```text
if queue empty:
    tick += 1
    pAP += max(1, roll(1D20) + player AP bonus)
    mAP += max(1, roll(1D20) + monster AP bonus)
    queue = all actors with AP >= threshold
    order descending AP; resolve exact tie once by random draw
    return (show AP for one frame)
if queue[0] == player and command is null:
    wait for player input
actor = queue.shift()
actor AP = 0
resolve actor action
if terminal:
    clear battle (including remaining queue)
else if player's command exhausted:
    command = null
preserve remaining queue and both AP
```
큐를 재정렬하는 것은 새 Tick 생성 시에만 실행한다. 같은 Tick 이미 확정한 동점 판정은 다시 굴리지 않는다. 각 Tick과 각 행동은 개별 원자적 step으로 저장한다.

### 7.3 명중과 피해
```text
natural=1D20
success = natural==20 || (natural!=1 && natural+trunc((a.LV-d.LV)/2)>=d.AC)
if not success: damage=0
else:
    multiplier = natural==20 ? 2 : 1
    damageRaw = roll([weapon.count*multiplier,weapon.sides])
              + roll([multiplier,attacker.STR])
              + floor(attacker.LV/5) + weapon.enh
    damage=max(1,damageRaw-defender.DR)
    HP=max(0,HP-damage)
```
실패 시 피해 주사위는 굴리지 않는다. 주사위 값, 보정, DR 전후 값은 상세 로그에 남긴다. 몬스터도 공격 엔진 동일 적용.

### 7.4 단일 행동
- 사용자 attack count 1 저장. UI 스케줄러는 플레이어 입력 대기가 아닐 때 자동으로 `step`마다 큐가 없으면 실제 Tick 1회와 큐 확정을 처리하고, 큐가 있으면 행동 1회를 처리한다. 각 step 단위 저장. Tick 표시 150ms, 준비 행동 350ms, 행동 결과 후 650ms 간격은 UI 연출이며 AP 규칙과 RNG 순서는 유지한다.
- 플레이어 공격 시도마다 remaining−1. miss도 계산, 몬스터 행동은 계산 제외.
- 중단/계속 UI는 제거한다. 내부 stop 명령은 저장 복원 시 미완료 명령 취소에 사용하며 큐와 AP는 유지.
- 저장 후 새로 열거나 JSON을 복원하면 미완료 명령만 취소한다. 플레이어 차례가 아니면 자동 진행하고, 플레이어 차례라면 새 명령을 기다린다. 메뉴가 열려 있는 동안은 UI 스케줄러를 정지한다.
- 물약/귀환은 한 번 사용 명령. 자신의 행동 전 죽으면 소모 없이 취소한다.
- 별도 자동 물약, 자동 탐색, 오프라인 진행은 없다.

### 7.5 전투 종료 순서
| 종료 | 원자적 처리 |
|---|---|
| 승리 | 종료 감지 → 골드·EXP → 레벨업 회복 → 드롭 판정·인벤토리 지급 → 셀 제거 → 전투 제거 → 시야 갱신 |
| 사망 | EXP의 현재 레벨 요구량 5% 손실(최소 0), 레벨/장비 유지, 마을로 이동, HP 전량 |
| 귀환 | 주문서 감소 → 목적지 지도 새로 생성 또는 마을 진입 → 큐 폐기 → 마을 HP 회복 |
| 명령 종료 | 전투 상태, AP, HP, 남은 큐 보존 |

- 각 완료된 행동에서 전투 통계를 집계하고 저장한다. 종료 시 보상 또는 손실·귀환 결과를 battleReport에 저장하며, 결과 확인은 표시만 해제하고 RNG·보상·위치를 변경하지 않는다. 결과 표시 중 일반 행동을 제한한다. 설정에서 결과 생략 가능(기본 false). 이전 버전 중간 전투의 통계는 이후 행동만 집계하고 표시한다.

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

### 9.1 소유와 착용
- 장비는 `Gear[]` 단일 보관, 장비창은 ID 참조. 동일 장비 2개도 ID는 별개.
- 소비 스택은 Record<itemId,qty>, 골드 별도.
- 자동 장비 수급은 인벤토리에만 추가. 시작 장비는 자동 착용.
- 양손 착용 시 방패 해제, 양손 무기 착용 중 방패 거부. 비교는 복사한 상태에서 임시 착용 후 스탯 산출.
- 잠긴 장비, 착용 장비는 판매/버리기 거부. 장비 교체·강화·거래는 전투 중 거부.

### 9.2 드롭
순서: 골드 → EXP → 공통 → 지역 → 몬스터 → 등급 → 고유 보스. 각 항목 bps×등급 배율(min10000). 독립 수량 주사위. 상자는 지역별 테이블, 등급 배율 없음. 획득 무기 인스턴스별 옵션 주사위는 정해진 면 수 적용. 상점/시작 옵션 0.

### 9.3 강화
`p=max(10,100−max(0,target−safe)×10)`. 현재 단계 +1이 target. 주문서 1개 소모 후 확률 판정. 실패 유지. 연속 강화 UI는 대상/목표/수량을 관리하고 단일 명령 반복, 성공률은 각 시도마다 갱신. 중단/주문서 부족 시 종료.

### 9.4 상점
- 진입 마을의 shop 목록에 정의가 있는 아이템만 구매.
- 정수 수량, 골드 충분, 아이템 ID 확인. 골드 차감과 아이템 지급 원자적.
- 판매는 마을만, 판매가=floor(price×0.5). 여러 장비는 고유 ID 목록(중복 거부), 스택은 수량. 강화/옵션 무관.
- 판매할 수 있는 대상만 선택, 전체 명령 실패 시 부분 지급 금지.
- 물약은 max(1,floor(MaxHP×roll/100)) 및 최대 HP 제한. HP가 가득 찼으면 사용 안 함.

## 10. 저장 상세

- IDB database `fantasy-rpg-v1` / object store `slots`, keyPath `id`.
- Game.version=1; 슬롯 ID 및 데이터 revision 별도.
- 기존 슬롯 열기와 JSON 복원 전에 validateGame 검사. 검증 후 현재 위치의 반경 2칸을 갱신하며 기존 탐사/방문 기록, 위치, 맵, 난수는 보존한다. v1 저장에 visited가 없으면 현재 위치부터 기록한다. 잘못된 버전/수치/참조/장비/맵/전투 상태 거부.
- 저장 payload는 직렬화 가능한 JSON 구조. 미래 스키마 마이그레이션은 구버전→다음 버전 순차 transformer를 구현하고 백업을 유지한다. v1 이외 입력은 현재 거부.
- 내보내기는 슬롯 단위 JSON, 가져오기는 검증 후 신규 UUID와 revision 0. 기존 슬롯 덮어쓰지 않는다.
- 자동 저장은 입력 및 완료된 step 단위. 수동 저장은 현재 revision CAS. 로그는 최근 1000개 메모리 보관, 저장 제외.
- 개인용이므로 체크섬, 암호화, 서버 계정 없음. JSON 임의 수정은 유효성 규칙 내 허용.
- 같은 origin의 브라우저 데이터에 종속되므로 다른 host/port에서는 JSON 이전 필요.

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
- 스크립트 balance: 같은 combat 수식 및 AP 동작 활용한 시드 비교. Tick을 실제 초로 가정하지 않는다.
- 빌드: `npm ci && npm test && npm run build`, `npm run preview`.
- GitHub CI에서 의존성 설치/빌드/테스트 실행; Pages 배포는 명시적으로 비공개 접근을 확인 후 수동 실행. 현재 최종 접근 제한은 검증되지 않았으므로 배포 미실행.
- 장기 개선은 ROADMAP과 TEST_PLAN의 잔여 항목 참고.

# DATA_SCHEMA — 모델과 데이터 계약
버전 1.0 · GDD 1.0 · 실제 구현 `src/engine/types.ts`

## 데이터 분리
`balance.json`은 레벨/HP/공식 계수/확률/안전강화/맵 크기/로그 수 등 변경 가능한 초기 규칙값. `content.json`은 불변 정의의 Dictionary. `Game`은 슬롯 단위 JSON 직렬화 가능 DTO. 타입 정의는 TS 소스가 형식의 기준이다.

## 공통
| 타입 | 형식·범위 |
|---|---|
| ID | 문자열, 정의 내 유일 |
| LV, EXP, HP, DR, 골드, 수량, 강화 | 정수, LV≥1, 현재 HP≥0, 나머지≥0 |
| AP Bonus | 정수, 음수 허용 |
| Dice | 튜플 [개수, 면수] 양의 정수 |
| 확률 rate | basis point 0~10000 |
| Grade | NORMAL, ELITE, RARE, BOSS |
| Slot | weapon, body, legs, helmet, gloves, boots, shield |
| Dir | N, NE, E, SE, S, SW, W, NW |
| Pos | {x,y}, 0부터 시작 |

## 정의 스키마
| 정의 | 필드 |
|---|---|
| ItemDef | id/name/kind/price/sprite, equipment slot, dice, ap, strSides/apSides, twoHanded, ac/dr/drQuarter |
| MobDef | id/name/baseLevel/str/con/ap/ac/dr/dice/aggressive/sprite/loot |
| Region | id/name/kind/bonus/exits/spawns/bosses/shops/loot/chestLoot |
| Loot | item, rate, qty Dice |
| content | items, monsters, regions, commonLoot, gradeLoot, uniqueLoot |

지역의 spawns 배열은 필드의 경우 한 목록, 던전은 층별 목록, 마을은 빈 배열. boss는 floor 문자열 key. 지역 출구는 반대 방향의 링크와 쌍을 이룸. rarity grade는 생성된 Mob 속성이다. 방어구 계수 drQuarter=4,5,6,8은 1/4 배수.

## 인스턴스
| 정의 | 필드 |
|---|---|
| Gear | id/item/enh/str/ap/source(start,shop,drop)/locked |
| Mob | id/def/grade/lv/hp/unique |
| MapState | id/w/h/cells/seen/visited(선택)/pos |
| Cell | null 또는 {kind:'MONSTER',mob}; {kind:'EXIT',dir,to}; {kind:'STAIRS',to}; {kind:'PORTAL',key}; {kind:'NPC',name}; {kind:'CHEST'} |
| Battle | threshold/tick/pAP/mAP/queue/first/target/command/stats(선택) |
| BattleStats | dealt/received/attacks/hits/criticals/potions/healed, partial/last(선택) |
| BattleReport | outcome(victory/death/return)/enemy/grade/lv/stats/expDelta/gold/loot/levelUps |
| BattleAction | attack remaining, potion item, return destination |

MapState.cells는 row-major 길이 w×h. seen은 탐색 인덱스→마지막 셀(null 포함) 스냅샷. 현재 시야 반경 2칸(맵 안에서 최대 25칸)을 갱신하고 과거 발견 기록은 유지한다. visited는 실제 진입/이동한 좌표의 중복 없는 인덱스 배열로, seen과 별도로 기록한다. 기존 v1 저장에서는 선택 필드이며 누락 시 현재 위치부터 기록한다. 과거 발견 기록은 보존한다. map 및 battle은 마을에서 null. player 위치는 MapState.pos이며 객체와 중첩 가능.

## 저장 DTO
```json
{
  "version":1,
  "id":"example-slot-uuid",
  "name":"모험가",
  "revision":0,
  "rng":123456,
  "serial":2,
  "lv":1,
  "exp":0,
  "hp":13,
  "gold":0,
  "gear":[
    {"id":"e1","item":"dagger","enh":0,"str":0,"ap":0,"source":"start","locked":false},
    {"id":"e2","item":"cloth","enh":0,"str":0,"ap":0,"source":"start","locked":false}
  ],
  "stack":{"red":10,"return":3},
  "equip":{"weapon":"e1","body":"e2"},
  "region":"START_TOWN",
  "floor":0,
  "map":null,
  "battle":null,
  "portals":[],
  "settings":{"detail":false}
}
```
- Game.battleReport 및 settings.skipBattleReport는 선택 필드. 기존 v1 저장은 계속 지원하며 생략 기본값 false, 기존 전투의 미집계 통계는 부분 집계로 표시. 결과는 확인 후 제거되며 이미 지급된 보상은 다시 계산하지 않는다.
- 고정 기본값은 balance.json 참조, 파생값 저장하지 않음.
- 읽기 시 버전, 타입/범위, 장비 참조, 옵션, 지역·층과 맵 좌표, mob 레벨 및 HP, 큐와 명령 검사.
- 세션 간 RNG 상태는 동일하게 복원; 슬롯 신규 복원은 신규 ID, revision 0.
- v1→미래 버전 변경은 단계별 마이그레이션 테스트 이후 도입, 지금은 지원하지 않는 버전 거부.

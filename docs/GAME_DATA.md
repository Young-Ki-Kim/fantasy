# GAME_DATA — 초기 독자 콘텐츠 데이터
버전 0.1 · 실제 원본은 src/data/content.json 및 balance.json.
데이터는 직접 제작한 학습용 초안이다. 기존 게임 원본 콘텐츠 또는 정확한 초기 리니지 사냥터 데이터를 재현하지 않는다. 최종 플레이테스트에서 조정될 수 있다.

## 지역 및 층별 등장

| 지역 ID | 표시명 | 보정 | 층 | 등장 몬스터 | 고유 보스 |
|---|---|---:|---|---|---|
| START_TOWN | 새벽섬 마을 | — | 마을 | — | — |
| START_FIELD | 새벽섬 초원 | +0 | 필드 | 들토끼, 푸른 나방, 가시쥐, 이끼 고블린, 안개 늑대 | 새벽 발톱 |
| START_DUNGEON | 파도 지하묘지 | +3 | B1F | 가시쥐, 묘지 해골 | — |
| START_DUNGEON | 파도 지하묘지 | +3 | B2F | 묘지 해골, 잿빛 망자 | 파도묘지 수호자 |
| WEST_TOWN | 돌바람 마을 | — | 마을 | — | — |
| WEST_FIELD | 돌바람 들판 | +5 | 필드 | 안개 늑대, 붉은엄니 전사, 이끼 고블린, 모래길 약탈자 | — |
| ORC_WOODS | 붉은엄니 숲 | +8 | 필드 | 붉은엄니 전사, 안개 늑대, 돌가죽 트롤 | — |
| EAST_TOWN | 에버린 마을 | — | 마을 | — | — |
| EAST_FIELD | 에버린 변경 | +10 | 필드 | 모래길 약탈자, 붉은엄니 전사, 돌가죽 트롤 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B1F | 묘지 해골, 잿빛 망자 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B2F | 묘지 해골, 잿빛 망자, 붉은엄니 전사 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B3F | 잿빛 망자, 돌가죽 트롤 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B4F | 돌가죽 트롤, 잿빛 망자, 모래길 약탈자 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B5F | 돌가죽 트롤, 황무지 거인 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B6F | 황무지 거인, 심연 망령 | — |
| WEST_DUNGEON | 잿빛 성채 지하 | +15 | B7F | 심연 망령, 황무지 거인, 검은 비룡 | 잿빛 철왕 |
| DESERT | 황금모래 황무지 | +20 | 필드 | 수정 딱정벌레, 수정개미 병사, 황무지 거인 | — |
| INSECT_DUNGEON | 수정개미 굴 | +25 | B1F | 수정 딱정벌레, 수정개미 병사 | — |
| INSECT_DUNGEON | 수정개미 굴 | +25 | B2F | 수정개미 병사, 수정 딱정벌레, 황무지 거인 | — |
| INSECT_DUNGEON | 수정개미 굴 | +25 | B3F | 수정개미 병사, 황무지 거인, 심연 망령 | 수정 여왕 |
| WYRM_VALLEY | 비룡 골짜기 | +30 | 필드 | 황무지 거인, 검은 비룡, 심연 망령 | 폭풍 비룡 |
| WYRM_DUNGEON | 용암심연 | +40 | B1F | 심연 망령, 검은 비룡 | — |
| WYRM_DUNGEON | 용암심연 | +40 | B2F | 검은 비룡, 용암 골렘 | — |
| WYRM_DUNGEON | 용암심연 | +40 | B3F | 검은 비룡, 용암 골렘, 황무지 거인 | — |
| WYRM_DUNGEON | 용암심연 | +40 | B4F | 용암 골렘, 심연 망령 | — |
| WYRM_DUNGEON | 용암심연 | +40 | B5F | 용암 골렘, 검은 비룡 | — |
| WYRM_DUNGEON | 용암심연 | +40 | B6F | 용암 골렘, 검은 비룡, 심연 망령 | 용암심연 파수왕 |

## 몬스터 정의
모든 몬스터는 5유형으로 분류하며 기존 기본 레벨, 지역, 등급 및 이름을 유지한다.

| ID | 이름 | LV | 유형 |
|---|---|---:|---|
| hare | 들토끼 | 1 | evasion |
| moth | 푸른 나방 | 1 | accuracy |
| rat | 가시쥐 | 2 | evasion |
| goblin | 이끼 고블린 | 3 | health |
| wolf | 안개 늑대 | 4 | evasion |
| orc | 붉은엄니 전사 | 6 | attack |
| bones | 묘지 해골 | 5 | balanced |
| ghoul | 잿빛 망자 | 9 | balanced |
| bandit | 모래길 약탈자 | 10 | attack |
| troll | 돌가죽 트롤 | 14 | health |
| scarab | 수정 딱정벌레 | 12 | accuracy |
| ant | 수정개미 병사 | 16 | accuracy |
| ogre | 황무지 거인 | 20 | attack |
| wraith | 심연 망령 | 22 | balanced |
| drake | 검은 비룡 | 28 | attack |
| golem | 용암 골렘 | 32 | health |
| boss_island | 새벽 발톱 | 9 | evasion |
| boss_crypt | 파도묘지 수호자 | 12 | balanced |
| boss_keep | 잿빛 철왕 | 25 | attack |
| boss_ant | 수정 여왕 | 24 | accuracy |
| boss_wyrm | 폭풍 비룡 | 35 | attack |
| boss_abyss | 용암심연 파수왕 | 44 | health |

## 아이템 정의
| 이름 | 기본 능력치 | 드롭 보조 | 가격 기준 |
|---|---|---|---:|
| 검 | ATK 1 | HIT | 1000 G |
| 상의 | DEF 0 | HP | 1000 G |
| 하의 | DEF 0 | HP | 500 G |
| 투구 | DEF 0 | HP | 500 G |
| 장갑 | DEF 0 | HP | 500 G |
| 신발 | DEF 0 | HP | 500 G |
| HP 회복 물약 | 소비 | — | 50 G |
| 귀환 주문서 | 소비 | — | 100 G |

장비는 판매하지 않고 드롭을 통해 획득한다. 모든 마을 잡화상: HP 회복 물약(50G), 귀환 주문서(100G). 강화 100G 고정, 주문서 없음. 드롭 테이블/수량/등급 배율은 content.json 및 신규 GDD를 기준으로 한다. 기존 무기/상의/물약 아이템 ID는 통합하며 폐기 품목을 제외했다. 방어구 5부위 드롭을 위해 기존 상의 드롭률을 나머지 부위에도 적용했다.

# DATA_SCHEMA — 모델과 데이터 계약 (v2)
정확한 타입은 src/engine/types.ts, 설정은 src/data/balance.json 및 content.json.
- Attributes: str/dex/agi/con. Stats: 위 4종, lv, atk, def, hit, dodge, maxHP.
- ItemDef: id/name/kind/price/sprite/slot/atk/def. 슬롯 6개, 소비 품목 red/return.
- Gear: id/item/enh/hit/hp/source/locked. 무기 HIT만, 방어구 HP만. 시작 장비 옵션 0.
- MobDef: id/name/baseLevel/type/aggressive/sprite/loot; type attack/accuracy/evasion/health/balanced.
- Game v2: 기존 캐릭터/맵/보상/로그 저장 필드 유지, allocation과 points 추가. 자유 분배 합 + 남은 점수 = LV−1.
- Battle: turn, round, initiative(player & monster D20 또는 비선공 선제 대기 null), potionUsed(턴당 한 번; 다음 플레이어 턴 초기화), target, command, stats. AP 필드 없음.
- v1 변환은 SDD §10 참고. 저장 후 revision 충돌 시 거부. 동일 IndexedDB 사용.
- 강화 및 난수는 엔진에서 원자 처리, 화면에는 계산 결과만 표시.

- 콘텐츠 드롭: Region.loot / MobDef.loot / commonLoot / typeLoot(MobType별) / gradeLoot(등급별)은 Loot[] (item, rate: bp, qty: Dice). randomGearLoot는 items(6종 장비 ID), gradeRates(최종 bp), uniqueRate, chestRate. 신규 콘텐츠 정의만 변경, 저장 스키마 v2 유지.

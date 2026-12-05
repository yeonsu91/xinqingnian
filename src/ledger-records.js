// CASE 02 register, transcribed from docs/data/game-dataset.json. Direct originals stay in reader-records.
import {originals} from './reader-records.js';

export const ledgerRecords = {
  "W-03": {"han": "娜拉", "ko": "인형의 집", "volume": 4, "issues": [6], "form": "문학", "summary": "아내를 인형처럼 대하는 가족 관계와 여성의 지위, 인물의 독립을 다룬다."},
  "W-06": {"han": "俄羅斯的我觀", "ko": "러시아에 대한 나의 견해", "volume": 8, "issues": [3], "form": "비문학", "summary": "소비에트 체제의 실험을 평가하고 노동자의 관리와 산업 및 생산의 재건 문제를 논한다. 영국의 대러시아 개입도 다룬다."},
  "W-07": {"han": "我們要從哪裡做起", "ko": "우리는 어디서부터 시작해야 하는가", "volume": 8, "issues": [3], "form": "비문학", "summary": "공동 소유 이후의 노동 조직과 곡물 및 석탄 생산의 재건을 논한다."},
  "W-08": {"han": "列甯：最可惡的和最可愛的", "ko": "레닌: 가장 증오스럽고 가장 사랑스러운 인물", "volume": 8, "issues": [3], "form": "비문학", "summary": "레닌의 사회주의적 실천과 그에 대한 평가를 다룬다."},
  "W-09": {"han": "克魯巴特金告英國工人", "ko": "크로폿킨이 영국 노동자들에게 고함", "volume": 8, "issues": [3], "form": "비문학", "summary": "러시아에 대한 무력 개입 중지와 정치적 자유, 중앙집권적 공산주의 실험에 대한 비판을 다룬다."},
  "W-10": {"han": "反動力怎麼幫忙", "ko": "반동 세력은 어떻게 도움이 되는가", "volume": 8, "issues": [4], "form": "비문학", "summary": "자유를 억압하는 반동이 혁명과 사회 변화에 미치는 영향을 논한다."},
  "W-12": {"han": "不自然淘汰", "ko": "부자연적 도태", "volume": 5, "issues": [2], "form": "문학", "summary": "귀족의 혈통 및 계급 관념과 유모 고용 및 육아 문제를 풍자한다."},
  "W-13": {"han": "空太鼓", "ko": "빈 북", "volume": 5, "issues": [5], "form": "문학", "summary": "국왕의 강제 명령과 과중한 노동, 군대와 그 해산을 다룬다. 역자 후기에는 비전쟁의 취지가 나타난다."},
  "W-14": {"han": "摩訶末的家族", "ko": "마호메트의 가족", "volume": 7, "issues": [2], "form": "문학", "summary": "러시아와 튀르키예의 전쟁 및 포로가 된 인물의 가족 관계를 다룬다."},
  "W-15": {"han": "二漁夫", "ko": "두 어부", "volume": 3, "issues": [1], "form": "문학", "summary": "파리 포위 상황에서 두 친구가 겪는 전쟁의 폭력이 중심이다."},
  "W-16": {"han": "關不住了", "ko": "가둘 수 없네", "volume": 6, "issues": [3], "form": "문학", "summary": "억누르려 해도 사라지지 않는 사랑을 노래한다."},
  "W-17": {"han": "夢與事實", "ko": "꿈과 사실", "volume": 8, "issues": [2], "form": "비문학", "summary": "희망 및 가치 판단과 사실 인식을 구분하는 러셀의 논의를 다룬다."},
};
export const ledgerIds = Object.keys(ledgerRecords);
export const publications = {...originals, ...ledgerRecords};

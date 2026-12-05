export const answers = [
  ['한 언어를 다른 언어로 정확하게 옮기는 일이라고 생각합니다.', '가장 익숙한 설명이군요.'],
  ['솔직히 이제는 AI가 대신해 줄 수 있는 작업 아닌가요?', '오늘날에는 그렇게 느낄 수도 있겠군요.'],
  ['다른 나라의 문화와 생각을 이해하고 전달하는 일이라고 생각합니다.', '언어 너머의 세계에도 관심이 있으시군요.'],
  ['글쎄요. 번역에 대해 그렇게 깊이 생각해 본 적은 없습니다.', '그렇다면 오늘은 조금 다른 관점에서 바라보시지요.'],
];

export const lines = {
  intro: [
    '…….',
    '오셨군요. 기다리고 있었습니다.',
    '요즘은 낯선 언어로 쓰인 글도 순식간에 읽을 수 있는 시대라지요.',
    '번역이라는 것이 예전보다 훨씬 익숙해진 모양입니다.',
    '그렇다면 하나 묻겠습니다.',
    '당신은 번역이란 어떤 일이라고 생각하십니까?',
  ],
  common: [
    '마침 당신에게 보여드리고 싶은 잡지가 있습니다.',
    '책상 위를 보십시오.',
  ],
  magazine: [
    '100여 년 전, 중국에서 발행된 잡지입니다.',
    '『新青年(신청년)』.',
    '당시 이 잡지에는 세계 각지에서 건너온 글들이 실렸습니다.',
    '소설과 희곡, 과학과 철학, 그리고 새로운 사회에 관한 이야기까지.',
    '서로 다른 사람들이, 서로 다른 글을 번역했지요.',
    '그런데 왜 하필 그 글들이었을까요?',
    '그리고 그렇게 모인 글들은 어떤 세계를 보여주고 있었을까요?',
  ],
  report: [
    '얼마 전, 한 조사원이 이 잡지에 남겨진 번역 기록을 분석했습니다.',
    '누가 어떤 글을 번역했는지, 어떤 글들이 소개되었는지.',
    '흩어진 기록들을 모아 하나의 보고서를 작성했지요.',
    '하지만 실제 기록을 대조해 보니, 그의 결론과 맞지 않는 부분들이 발견되었습니다.',
    '보고서는 결국 승인되지 못했습니다.',
  ],
  mission: [
    '한 가지 제안을 하지요.',
    '이 보고서를 당신이 다시 조사해 보는 겁니다.',
    '어떤 사람들이 어떤 글을 선택했는지.',
    '그 선택은 시간이 지나면서 어떻게 달라졌는지.',
    '그리고 서로 다른 번역문들은 어떤 관계를 맺고 있었는지.',
    '이 잡지에 남겨진 기록들을 직접 연결해 보십시오.',
    '어쩌면 한 편의 번역문만 들여다볼 때는 보이지 않았던 무언가를 발견하게 될지도 모르지요.',
  ],
  why: [
    '이 잡지를 처음 바라보는 사람에게는 이전 조사원이 보지 못했던 것이 보일 수도 있으니까요.',
    '어떤 결론을 내릴지는 당신에게 맡기겠습니다.',
  ],
  brief: [
    '좋습니다.',
    '이전 조사원의 결론도, 제 말도 그대로 믿을 필요는 없습니다.',
    '기록을 살펴보고 스스로 판단하십시오.',
  ],
  farewell: [
    '필요한 기록은 옆방에 준비되어 있습니다.',
    '그럼, 좋은 발견이 있기를.',
  ],
};

const next = {
  branch: 'common',
  common: 'waitMagazine',
  brief: 'permit',
  farewell: 'done',
};

export function newVisit() {
  return { step: 'intro', line: 0, revealed: false, answer: null, magazine: false,
    report: false, stamped: false, mission: false, permit: false, farewell: false };
}

export function dialogue(visit) {
  return visit.step === 'branch' ? [answers[visit.answer][1]] : lines[visit.step];
}

export function choices(visit) {
  const current = dialogue(visit);
  if (!visit.revealed || current?.length !== visit.line + 1) return [];
  if (visit.step === 'intro') return answers.map(([answer]) => answer);
  if (visit.step === 'mission') return [
    '좋습니다. 직접 조사해 보겠습니다.',
    '그런데 왜 하필 저에게 이 일을 맡기는 겁니까?',
  ];
  if (visit.step === 'why') return ['그렇다면 조사해 보겠습니다.'];
  return [];
}

export function evidence(visit) {
  if (visit.step === 'magazine' || visit.step === 'report') return visit.step;
  return null;
}

export function canCloseEvidence(visit) {
  const current = dialogue(visit);
  return Boolean(evidence(visit) && visit.revealed && current.length === visit.line + 1);
}

function move(visit, step, changes = {}) {
  return { ...visit, ...changes, step, line: 0, revealed: false };
}

export function updateVisit(visit, action) {
  const current = dialogue(visit);
  switch (action.type) {
    case 'reveal':
      return current && !visit.revealed ? { ...visit, revealed: true } : visit;
    case 'advance':
      if (!current || !visit.revealed || choices(visit).length || canCloseEvidence(visit)) return visit;
      if (visit.line + 1 < current.length) return { ...visit, line: visit.line + 1, revealed: false };
      if (next[visit.step] === 'done') {
        return visit.permit && visit.mission && visit.report && visit.magazine
          ? move(visit, 'done', { farewell: true }) : visit;
      }
      return next[visit.step] ? move(visit, next[visit.step]) : visit;
    case 'choose':
      if (!choices(visit)[action.index]) return visit;
      if (visit.step === 'intro') return move(visit, 'branch', { answer: action.index });
      if (visit.step === 'mission' && action.index === 1) return move(visit, 'why');
      return move(visit, 'brief', { mission: true });
    case 'inspect':
      if (visit.step === 'waitMagazine' && action.name === 'magazine') return move(visit, 'magazine');
      if (visit.step === 'waitReport' && action.name === 'report') return move(visit, 'report');
      return visit;
    case 'closeEvidence':
      if (!canCloseEvidence(visit)) return visit;
      return visit.step === 'magazine'
        ? move(visit, 'waitReport', { magazine: true })
        : move(visit, 'mission', { report: true });
    case 'takePermit':
      return visit.step === 'permit' && visit.mission ? move(visit, 'farewell', { permit: true }) : visit;
    default:
      return visit;
  }
}

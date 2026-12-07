const labels = {
  missing: '공동 전시하기', published: '공동 전시 철회', withdrawn: '공동 전시 재등록',
  unavailable: '공개 상태 다시 확인', unconfirmed: '공개 상태 다시 확인',
  lost: '공동 전시 소유권 확인 불가', hidden: '운영 검토로 전시 숨김',
};
const operations = { missing: 'register', published: 'withdraw', withdrawn: 'republish' };
const confirmations = {
  register: '전시 링크를 아는 누구나 이 특별호 지면과 편집자 정보를 열람하도록 공개하시겠습니까?',
  republish: '전시 링크를 아는 누구나 같은 특별호 지면과 편집자 정보를 열람하도록 다시 공개하시겠습니까?',
  withdraw: '공동 전시에서 내 특별호를 내리시겠습니까? 내 특별호와 PNG는 계속 열 수 있습니다.',
};
const success = { published: '공동 전시에 등록되었습니다.', withdrawn: '공동 전시를 철회했습니다.' };

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function exhibitionManagement({ service, publication, signal, known, onState }) {
  const panel = element('div', '', 'exhibition-management');
  const action = element('button', '공개 상태 확인 중', 'issue-tab exhibition-browsing__manage');
  const note = element('p', '', 'exhibition-management__note');
  const confirm = element('div', '', 'exhibition-management__confirm');
  const question = element('p', '');
  const yes = element('button', '확인', 'issue-tab');
  const cancel = element('button', '취소', 'issue-tab');
  action.type = yes.type = cancel.type = 'button';
  note.setAttribute('role', 'status');
  confirm.append(question, yes, cancel);
  confirm.hidden = true;
  panel.append(action, note, confirm);
  let current = { status: 'unavailable' };
  let pending = true;
  let configured = false;

  const requestSignal = () => AbortSignal.any([signal, AbortSignal.timeout(8000)]);

  function display(text = '') {
    if (signal.aborted) return;
    action.disabled = !configured || pending || ['hidden', 'lost'].includes(current.status);
    action.textContent = pending ? '공개 상태 확인 중' : labels[current.status];
    note.textContent = text;
    note.hidden = !text;
  }

  async function refresh() {
    pending = true;
    display();
    configured = await service.configured();
    if (!configured) {
      pending = false;
      display('공동 전시 연결을 준비 중입니다.');
      return;
    }
    current = await service.status(publication.id, { known: known(), signal: requestSignal() });
    if (signal.aborted) return;
    pending = false;
    onState(current);
    display({
      lost: '등록했던 익명 세션을 찾을 수 없습니다. 기존 공개본의 변경은 운영자에게 문의해 주세요.',
      hidden: '현재 운영자가 숨긴 작품입니다.',
      unavailable: '공개 상태를 확인할 수 없습니다. 내 특별호는 계속 감상할 수 있습니다.',
    }[current.status]);
  }

  action.onclick = () => {
    if (pending || signal.aborted) return;
    const operation = operations[current.status];
    if (!operation) { void refresh(); return; }
    question.textContent = confirmations[operation];
    confirm.hidden = false;
    yes.textContent = current.status === 'published' ? '철회 확인' : '공개 동의';
    yes.focus({ preventScroll: true });
  };
  cancel.onclick = () => {
    confirm.hidden = true;
    action.focus({ preventScroll: true });
  };
  yes.onclick = async () => {
    if (pending || signal.aborted || confirm.hidden) return;
    const operation = operations[current.status];
    if (!operation) return;
    confirm.hidden = true;
    pending = true;
    display('서버 응답을 기다리고 있습니다.');
    let reply = await service.change(publication, operation, current.version, { signal: requestSignal() });
    if (signal.aborted) return;
    let text;
    if (reply?.status === 'conflict') {
      reply = reply.current ?? { status: 'unconfirmed' };
      text = '다른 곳에서 전시 상태가 바뀌었습니다. 현재 상태를 확인해 주세요.';
    } else if (reply?.status === 'rejected') {
      const code = reply.code;
      reply = await service.status(publication.id, { known: known(), signal: requestSignal() });
      text = code === 'PT429' || code === '429' ? '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'
        : code === 'edition' ? '공개용 지면을 확인할 수 없습니다. 발행 제목·닉네임과 지면 버전을 확인해 주세요.'
        : '서버에서 이 요청을 승인하지 않았습니다.';
    } else if (!reply || reply.status === 'unconfirmed') {
      const latest = await service.status(publication.id, { known: known(), signal: requestSignal() });
      reply = latest.status === 'unavailable' ? { status: 'unconfirmed' } : latest;
      text = '요청 응답을 받지 못했습니다. 현재 공개 상태를 확인해 주세요.';
    } else text = success[reply.status];
    if (signal.aborted) return;
    current = reply;
    pending = false;
    onState(current);
    display(text);
    if (!action.disabled) action.focus({ preventScroll: true });
  };

  void refresh();
  return panel;
}

import { unlockCode } from './cabinet-state.js';
import { marks, pageId, complete } from './study-state.js';
import { contents, foldersOpen, pairs } from './board-state.js';
import { originals } from './reader-records.js';
import { confirmedRow, rowKey, fullyFiled } from './reader-state.js';
import { evidenceRepairs, evidenceTheme } from './content-ruling.js';
import { crossSolution, unreadIndexRows } from './investigation-solve.js';

export async function solveInvestigation(task, { room, resources, act, move, panel, board, dials, study, cue, select, describe }) {
  const { kind, id } = task;
  const puzzle = () => room.puzzle;
  const reach = async view => { if (room.view !== view) await move(view); };
  const finish = condition => { if (!condition) throw Error('조사 지원 조작 미완료 · ' + kind); };
  const keepPanel = ['key-find','key-take'].includes(kind) ? 'content-report'
    : kind === 'publication' && room.view === 'reader' && puzzle().reader.current === id ? 'reader-index' : null;
  if (room.panel && room.panel !== keepPanel) await act('close');

  switch (kind) {
    case 'index': {
      if (!puzzle().request) { await reach('desk'); await act('application', 350); }
      const rows = unreadIndexRows(puzzle(), resources.case);
      for (const row of rows) {
        const volume = resources.case.rows[row].volume;
        if (room.view !== 'index') await reach('bookcase');
        await act('volume-' + volume);
        await act('row-' + row, 310);
      }
      return finish(puzzle().request && !unreadIndexRows(puzzle(), resources.case).length);
    }
    case 'stencil': {
      if (!['drawer','sheet'].includes(room.view) || !puzzle().drawerOpen) {
        await reach('desk');
        if (!puzzle().drawerOpen) await act('drawer-toggle');
        await act('drawer');
      }
      if (puzzle().stencil === 'world') {
        if (room.view === 'sheet') await act('case-close');
        await act('stencil');
      }
      if (room.view !== 'sheet') await act('sheet');
      if (puzzle().stencil === 'slot') {
        select('stencil'); await act('sheet-target');
      }
      for (let i = 0; i < 4 && !puzzle().aligned; i++) await act('rotate');
      return finish(puzzle().aligned);
    }
    case 'lock': {
      if (room.view !== 'lock') { await reach('bookcase'); await act('locked-number'); }
      describe(resources.hints['숫자 자물쇠'].supportSource.replace(/^“|”$/g,''));
      for (let i = 0; i < unlockCode.length; i++) {
        const offset = (Number(unlockCode[i]) - puzzle().wheels[i] + 15) % 10 - 5;
        if (offset) {
          await cue('[data-face="' + (i + 1) + '"]', 150);
          await dials.advance(i, offset);
        }
      }
      return finish(puzzle().unlocked);
    }
    case 'signature': {
      if (puzzle().study.doc !== id || !['worktable','document','comparison'].includes(room.view)) {
        if (!['worktable','cabinet'].includes(room.view)) await reach('cabinet');
        await act('record-' + id);
      }
      if (room.view === 'comparison') {
        const mark = puzzle().study.mark;
        if (marks[id].includes(mark) && !puzzle().study.identified.includes(mark)) await act('person-' + mark);
        if (room.view === 'comparison') await act('study-close');
      }
      if (complete(puzzle().study, id)) return;
      if (room.view === 'worktable' && id === 'M-04' && !room.held.includes('magnifier')) await act('magnifier');
      if (room.view === 'worktable') await act('inspect');
      for (const pid of marks[id]) {
        const s = puzzle().study;
        if (s.identified.includes(pid)) continue;
        if (room.view === 'comparison') await act('study-close');
        if (!resources.study.docs[pageId(puzzle().study)].signs.some(sign => sign.person === pid)) await act('turn-leaf');
        if (id === 'M-04' && !puzzle().study.captured.includes(pid) && !study.ui.lens) {
          if (!room.held.includes('magnifier')) {
            await act('study-close'); await act('magnifier'); await act('inspect');
          }
          await act('slot-magnifier');
        }
        if (study.ui.lens) study.aimLens(pid);
        await act('mark-' + pid, study.ui.lens ? 700 : 110);
        await act('person-' + pid, 230);
      }
      return finish(complete(puzzle().study, id));
    }
    case 'threads': {
      await reach('board');
      const b = puzzle().board;
      board.cancel();
      for (const key of Object.keys(b.edges)) {
        if (pairs.includes(key) || b.edges[key] === 'fixed') continue;
        await cue('[data-edge="' + key + '"]', 135);
        board.selectEdge(key);
        await act('board-remove');
      }
      for (const pair of pairs) {
        if (Object.hasOwn(b.edges, pair)) continue;
        for (const pin of pair.split('/')) {
          await cue('[data-pin="' + pin + '"]', 135);
          board.pin(pin);
        }
      }
      await act('board-verify', 180);
      return finish(foldersOpen(b));
    }
    case 'folder': {
      if (room.view !== 'folder' || puzzle().board.folder !== id) { await reach('worktable'); await act('folder-' + id); }
      const b = puzzle().board, owner = contents[id][0];
      if (b.tags[id] !== owner) { await act('folder-compare'); await act('person-' + owner); }
      else if (b.face !== 'cover') await act('folder-cover');
      await act('folder-tag'); await act('folder-mount');
      return finish(b.attached.includes(id));
    }
    case 'analysis': {
      await reach('board'); await act('board-' + id, 250);
      return finish(room.panel === { degree:'result', timeline:'timeline-result', theme:'theme-result' }[id]);
    }
    case 'publication': {
      await reach('reader');
      const r = puzzle().reader, original = originals[id];
      if (r.current !== id) await act('read-' + id);
      const draft = r.drafts[id];
      if (!confirmedRow(original, draft.row)) {
        const row = resources.case.rows.findIndex(value => confirmedRow(original, rowKey(value)));
        finish(row >= 0);
        if (!room.panel) await act('reader-index');
        await act('volume-' + resources.case.rows[row].volume);
        await act('row-' + row, 240);
      } else if (room.panel) await act('close');
      if (draft.form !== original.form) await act('reader-form-' + (original.form === '문학' ? 0 : 1), 225);
      await act('reader-lever', 200);
      return finish(r.arrived.includes(id));
    }
    case 'reader-register':
      await reach('reader');
      if (!puzzle().reader.ledgerOpen) await act('reader-file');
      await act('reader-lever', 230);
      return finish(fullyFiled(puzzle().reader));
    case 'key-find':
    case 'key-take':
      if (!room.panel) { await reach('desk'); await panel('content-report'); }
      await act(kind === 'key-find' ? 'c3-pocket' : 'c3-take', 275);
      return finish(kind === 'key-find' ? puzzle().content.discovered : puzzle().content.key === 'slot');
    case 'key-insert':
    case 'key-turn':
      if (room.view !== 'keycab') { await reach('bookcase'); await act('c3-cab'); }
      if (kind === 'key-insert') select('key');
      await act('c3-lock', 300);
      return finish(kind === 'key-insert' ? puzzle().content.key === 'lock' : puzzle().content.open);
    case 'knife':
      if (!['room','desk'].includes(room.view)) await reach('desk');
      await act('paper-knife', 200);
      return finish(room.held.includes('paper-knife'));
    case 'envelope':
      if (room.view !== 'packet') { await reach('keycab'); await act('c3-packet'); }
      select('paper-knife'); await act('c3-seam', 320);
      return finish(puzzle().content.unsealed);
    case 'evidence': {
      await reach('reading');
      const c = puzzle().content;
      if (c.registerOpen) await act('case-close');
      if (c.work !== id) await act('c3-work-' + id);
      const draft = c.drafts[id], plan = evidenceRepairs(c);
      for (const slot of plan.remove) await act('c3-remove-' + slot);
      for (const slot of plan.clear) await act('c3-place-' + slot);
      for (const line of plan.add) {
        await act('c3-pencil'); await act('c3-line-' + line, 175);
      }
      for (const [i, slot] of draft.entries()) {
        if (!slot || slot.theme === evidenceTheme(slot.evidence)) continue;
        await act('c3-card-' + evidenceTheme(slot.evidence));
        await act('c3-place-' + i, 175);
      }
      await act('c3-stamp', 225);
      return finish(Boolean(c.arrivals[id]));
    }
    case 'content-register':
      await reach('reading');
      if (!puzzle().content.registerOpen) await act('c3-register');
      await act('c3-stamp', 225);
      return finish(puzzle().content.register === 'returned');
    case 'cross':
    case 'cross-second': {
      await reach('board');
      const f = puzzle().final, b = puzzle().board, second = kind === 'cross-second';
      const answer = crossSolution(f, b, second);
      finish(answer);
      const current = second ? [...f.second.works] : [...f.works, f.topic];
      for (const [i, old] of current.entries()) {
        if (old && old !== answer[i] && answer.includes(old)) await act('final-remove-' + i);
      }
      for (const [i, value] of answer.entries()) {
        if (current[i] === value) continue;
        await cue('[data-node="' + value + '"]', 140);
        await panel('final-detail', () => { f.detail = value; });
        await act('final-adopt-' + i);
      }
      await act('final-verify', 220);
      return finish(second ? f.second.sorted : f.complete);
    }
    default: throw Error('정의되지 않은 조사 지원 작업');
  }
}

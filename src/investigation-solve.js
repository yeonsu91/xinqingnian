import { documents, complete } from './study-state.js';
import { canAnalyze, contents, foldersOpen } from './board-state.js';
import { originals } from './reader-records.js';
import { folderAvailable, fullyFiled } from './reader-state.js';
import { works, themes } from './content-records.js';
import { registerAvailable, themeReady } from './theme-register.js';
import { verdict, secondVerdict } from './final-state.js';
import { publications } from './ledger-records.js';

const task = (kind, label, id = '') => ({ kind, label, id });
export const sameTask = (a, b) => Boolean(a && b && a.kind === b.kind && a.id === b.id);

export function unreadIndexRows(c, data) {
  return data.application.records.flatMap(record => {
    const row = data.rows.findIndex(item => item.originalTitle === record.originalTitle);
    return row >= 0 && !c.rows.some(i => data.rows[i]?.originalTitle === record.originalTitle) ? [row] : [];
  });
}

export function currentInvestigation(room, resources) {
  if (!room.reportRead) return null;
  const c = room.puzzle;
  const { study, board, reader, content, final } = c;
  if (final.started) {
    if (!final.active || final.second?.complete || final.report) return null;
    if (!final.complete) return task('cross', '교차 조사 Ⅰ · 증거와 공통 주제');
    if (final.second) return task('cross-second', '교차 조사 Ⅱ · 전쟁과 폭력');
    return null;
  }
  if (content.started) {
    if (content.themeReported || content.pending || content.register === 'sending') return null;
    if (!content.discovered) return task('key-find', '연구 가설 보고서의 열쇠 포켓');
    if (content.key === 'pocket') return task('key-take', '내용 검토 자료 보관함 열쇠 획득');
    if (content.key === 'slot') return task('key-insert', '내용 검토 자료 보관함에 열쇠 꽂기');
    if (!content.open) return task('key-turn', '열쇠 돌려 보관함 열기');
    if (!room.held.includes('paper-knife') && !content.unsealed) return task('knife', '책상에서 페이퍼 나이프 획득');
    if (!content.unsealed) return task('envelope', '내용 검토 자료 봉투 개봉');
    if (themeReady(content, board, study, reader)) return task('analysis', 'THEME 분석과 3차 조사보고서', 'theme');
    if (registerAvailable(content) && content.register === 'idle') return task('content-register', '내용 검토 장부 통합');
    const id = [content.work, ...Object.keys(works)].find(id => Object.hasOwn(works, id) && !content.arrivals[id]);
    return id ? task('evidence', '근거와 주제 · ' + publications[id].ko, id) : null;
  }
  if (reader.started) {
    if (reader.cuePending || reader.pending || reader.batch === 'sending' || reader.timelineReported) return null;
    if (fullyFiled(reader)) return task('analysis', 'TIMELINE 분석과 2차 조사보고서', 'timeline');
    if (folderAvailable(reader)) return task('reader-register', '게재 기록 장부 통합');
    const id = [reader.current, ...Object.keys(originals)].find(id => Object.hasOwn(originals, id) && !reader.arrived.includes(id));
    return id ? task('publication', '게재 기록과 글의 형식 · ' + originals[id].ko, id) : null;
  }
  if (board.reported) return null;
  if (!c.unlocked) {
    if (c.aligned) return task('lock', '자료 보관함 숫자 자물쇠');
    if (!c.request || unreadIndexRows(c, resources.case).length) return task('index', '보관함 암호 단서 · 신청서와 게재 색인');
    return task('stencil', '보관 번호표와 판독지 정렬');
  }
  const doc = [study.doc, ...documents].find(id => documents.includes(id) && !complete(study, id));
  if (doc) return task('signature', '번역자 사인 대조 · ' + resources.study.docs[doc === 'M-05' ? 'M-05-p1' : doc].ko, doc);
  if (!foldersOpen(board)) return task('threads', '번역자와 작품의 붉은 실');
  if (canAnalyze(board, study)) return task('analysis', 'DEGREE 분석과 1차 조사보고서', 'degree');
  const id = [board.folder, ...Object.keys(contents)].find(id => Object.hasOwn(contents, id) && !board.attached.includes(id));
  return id ? task('folder', '기록철 이름표 등록 · ' + resources.study.people[contents[id][0]].ko, id) : null;
}

// Find combinations allowed by the same verdict as manual play. Keep as many
// of the player's current choices in place as the verdict allows.
export function crossSolution(final, board, second) {
  const available = Object.keys(publications).filter(id => board.positions[id]);
  const current = second ? final.second.works : [...final.works, final.topic];
  let best = null;
  let score = -1;
  for (const a of available) for (const b of available) {
    if (a === b) continue;
    for (const c of second ? available : Object.keys(themes)) {
      if (second && (c === a || c === b)) continue;
      const result = second ? secondVerdict({ works: [a, b, c] }, board) : verdict({ works: [a, b], topic: c }, board);
      if (!result || !Object.values(result).every(Boolean)) continue;
      const candidate = [a, b, c];
      const kept = candidate.filter((id, i) => id === current[i]).length;
      if (kept === current.length) return candidate;
      if (kept > score) { best = candidate; score = kept; }
    }
  }
  return best;
}

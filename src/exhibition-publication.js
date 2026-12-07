import { editionManuscript } from './issue-result.js';
import { variants } from './manuscript-variants.js';
import { options } from './printing-design-options.js';
import { freezePublication } from './printing-placement.js';
import { curationNotice } from './printing-titles.js';

const renderer = 'room04-a3-v1';
const reference = /^(MSS-(?:00[1-9]|0[12][0-9]|030))-(base|[ABC])@room03-v1$/;
const controls = /[\u0000-\u001f\u007f-\u009f]/u;
export const publicationUUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const designFields = Object.keys(options);

export function restoreExhibitionPublication(id, edition) {
  if (!publicationUUID.test(id) || edition?.renderer !== renderer
    || typeof edition.title !== 'string' || !edition.title.trim() || [...edition.title].length > 128 || controls.test(edition.title)
    || typeof edition.nickname !== 'string' || [...edition.nickname].length > 64 || controls.test(edition.nickname)
    || !Array.isArray(edition.works) || edition.works.length !== 4
    || !designFields.every(key => options[key].some(value => value.id === edition.design?.[key]))) {
    throw Error('공개 지면의 버전 또는 표시 정보를 확인할 수 없습니다.');
  }
  const refs = edition.works.map(value => typeof value === 'string' ? value.match(reference) : null);
  if (refs.some(value => !value) || refs[0][2] === 'base' || new Set(refs.map(value => value[1])).size !== 4) {
    throw Error('공개 지면의 원고 참조를 확인할 수 없습니다.');
  }
  const items = refs.map(([, id, option]) => editionManuscript(id, option === 'base' ? null : option));
  const representativeId = items[0].id;
  const profile = variants[representativeId].options[items[0].option].profileLabel;
  const design = Object.fromEntries(designFields.map(key => [key, edition.design[key]]));
  return freezePublication({ items, representativeId, profile }, {
    phase: 'typeset-prep', slots: items.map(item => item.id), title: edition.title, nickname: edition.nickname,
    design: { template: design.template, overrides: design },
  }, id, curationNotice);
}

export function exhibitionPayload(publication) {
  const design = Object.fromEntries(designFields.map(key => [key, publication.design?.[key]]));
  const edition = { renderer: publication.renderVersion, title: publication.title,
    nickname: publication.nickname.trim(), design, works: publication.articles.map(article => article.copyVersion) };
  const restored = restoreExhibitionPublication(publication.id, edition);
  if (['version', 'designVersion', 'renderVersion', 'fonts', 'title', 'byline', 'profile', 'publisher', 'imprint',
    'masthead', 'secondaryMasthead', 'curationNotice', 'order', 'representativeId', 'articles']
    .some(field => JSON.stringify(publication[field]) !== JSON.stringify(restored[field]))) {
    throw Error('이 발행본의 인쇄 지면과 공개용 재현본이 일치하지 않습니다.');
  }
  return edition;
}

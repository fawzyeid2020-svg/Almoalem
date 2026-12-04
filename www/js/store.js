// Small cache of reference data (stages, grades, subjects, groups) used across pages.
import { E } from './api.js';

const cache = {};
export async function ref(name, force) {
  if (!cache[name] || force) cache[name] = E.list(name).catch(e => { delete cache[name]; throw e; });
  return cache[name];
}
export const invalidate = (...names) => names.forEach(n => delete cache[n]);
export async function refs() {
  const [stages, grades, subjects, groups] = await Promise.all(['stages', 'grades', 'subjects', 'groups'].map(n => ref(n)));
  const byId = arr => new Map(arr.map(x => [x.id, x]));
  const G = byId(grades), S = byId(subjects), ST = byId(stages), GR = byId(groups);
  return {
    stages, grades, subjects, groups, G, S, ST, GR,
    gradeName: id => G.get(id)?.name || '—',
    subjectName: id => S.get(id)?.name || '—',
    groupName: id => GR.get(id)?.name || '—',
    gradeOpts: () => stages.flatMap(st => grades.filter(g => g.stage_id === st.id).map(g => [g.id, `${g.name}`])).concat(grades.filter(g => !ST.has(g.stage_id)).map(g => [g.id, g.name])),
    subjectOpts: () => subjects.map(s => [s.id, s.name]),
    groupOpts: (filter = () => true) => groups.filter(filter).map(g => [g.id, `${g.name} – ${S.get(g.subject_id)?.name || ''} – ${G.get(g.grade_id)?.name || ''}`]),
    groupLabel: g => g ? `${g.name} · ${S.get(g.subject_id)?.name || ''} · ${G.get(g.grade_id)?.name || ''}` : '—',
  };
}
export const state = { me: null };

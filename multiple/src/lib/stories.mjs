// Headlines: a list that grows as more news loads, and the person's saved ones (see test/lib/stories.test.mjs).
export function createStoryIndex(initial = []) {
  const list = [];
  const at = new Map();
  const add = (n) => {
    if (!n || !n.title) return -1;
    let i = at.get(n.title);
    if (i === undefined) { i = list.push(n) - 1; at.set(n.title, i); }
    return i;
  };
  initial.forEach(add);
  return { add, get: (i) => list[i], find: (title) => list[at.get(title)] };
}

const titleOf = (x) => (typeof x === 'string' ? x : x && typeof x.title === 'string' ? x.title : null);

// Saved entries are whole headlines; the earlier version saved bare titles, looked up in what has loaded.
export function readSaved(saved, lookup) {
  return (Array.isArray(saved) ? saved : []).map((x) => (typeof x === 'string' ? lookup(x) : titleOf(x) ? x : null)).filter(Boolean);
}

export const isSaved = (saved, title) => Array.isArray(saved) && saved.some((x) => titleOf(x) === title);

export function toggleSaved(saved, item) {
  const list = Array.isArray(saved) ? saved : [];
  if (isSaved(list, item.title)) return list.filter((x) => titleOf(x) !== item.title);
  const { title, site, publishedDate, url } = item;
  return [{ title, site, publishedDate, url }, ...list];
}

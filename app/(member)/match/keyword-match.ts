// app/(member)/match/keyword-match.ts
// Keyword detection for Job Match. Kept out of page.tsx so it can be unit
// tested (a page module may only export the page).

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * True when `text` (already lower case) names `keyword` as a whole token,
 * not as part of a longer word: "java" is not found in "javascript", "rest"
 * not in "interest", "express" not in "expressed".
 *
 * "+", "#" and "." count as part of a token, so "c++", "c#" and "node.js"
 * stay whole, while a full stop after a word still ends it ("we use react.").
 * A few endings keep the same skill: "js" (reactjs), "s" (plurals) and "ful"
 * (RESTful), plus "ly" for "remote" only (remotely; "expressly" is not
 * Express). A version number may follow: "python3", "vue3", "css3", "html5".
 * Keywords of three letters or fewer also count "-" as part of the token, so
 * "go-to" is not read as Go.
 */
export function mentionsKeyword(text: string, keyword: string): boolean {
  const short = keyword.length <= 3;
  const before = short ? 'a-z0-9+#.\\-' : 'a-z0-9+#.';
  const after = short ? 'a-z0-9+#\\-' : 'a-z0-9+#';
  const endings = keyword === 'remote' ? '(?:js|s|ly|ful)?' : '(?:js|s|ful)?';
  return new RegExp(`(?:^|[^${before}])${escapeRegExp(keyword)}${endings}\\d*(?![${after}])`).test(text);
}

// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = ":root{--bg:#F3F4F1;--surface:#fff;--ink:#16181A;--accent:#B3122B}\nbody{background:var(--bg);color:var(--ink);font:400 17px/1.6 'IBM Plex Sans',Arial,sans-serif}\n.btn{height:48px;padding:0 22px;border:0;border-radius:4px;font-weight:600;cursor:pointer}\n.btn-primary{background:var(--accent);color:#fff}\n.btn-primary:hover{background:#961026}\n.btn-primary:active{background:#8A0E22}\n:focus-visible{outline:3px solid var(--accent);outline-offset:2px}";

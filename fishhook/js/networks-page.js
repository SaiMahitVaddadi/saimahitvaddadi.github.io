// The networks page: starts the explorer and sends a picked reaction to the first page, where its arrows are drawn.
import { initNetworks } from './networks.js?v=f17375fc';
import { loadJSON, loadRDKit } from './chem.js?v=f17375fc';

const strip = (s) => String(s || '').replace(/:\d+\]/g, ']');
async function toArrows(r) {
  const M = await loadJSON('data/mechanisms.json').catch(() => []);
  const known = (r.mech_id && M.find((m) => m.id === r.mech_id)) || (r.smiles && M.find((m) => strip(m.gold) === strip(r.smiles)));
  location.href = './' + location.search + (known ? '#r=' + encodeURIComponent(known.id) : '#rxn=' + encodeURIComponent(r.smiles) + '&name=' + encodeURIComponent(r.label || ''));
}
initNetworks({ loadJSON, getRDKit: () => loadRDKit().catch(() => null), showMechanismFor: toArrows })
  .catch((e) => { console.error(e); document.getElementById('nx-canvas').innerHTML = '<div class="loading"><b>That didn’t load.</b><a class="btn" href="">Try again</a></div>'; });

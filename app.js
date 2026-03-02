// Kalkulator Kriptografi Klasik (A-Z)
// - Vigenere
// - Affine
// - Playfair (grid 5x6 untuk 26 huruf)
// - Hill 2x2
// - Enigma (rotor I/II/III, reflector B, plugboard, stepping double-step)

const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function mod(n, m){ return ((n % m) + m) % m; }
function gcd(a,b){ while(b){ [a,b]=[b,a%b]; } return Math.abs(a); }

function toAZUpper(s){ return (s||"").toUpperCase().replace(/[^A-Z]/g, ""); }
function idx(c){ return A.indexOf(c); }
function chr(i){ return A[mod(i,26)]; }

function setStatus(msg, isErr=false){
  const el = document.getElementById("status");
  el.textContent = msg || "";
  el.style.color = isErr ? "#ff9aa6" : "";
}

// ---------------- VIGENERE ----------------
function vigenereTransform(text, key, decrypt=false){
  const K = toAZUpper(key);
  if(!K.length) throw new Error("Key Vigenere tidak boleh kosong.");
  let j = 0;
  let out = "";
  for(const ch0 of (text||"")){
    const ch = ch0.toUpperCase();
    const p = idx(ch);
    if(p === -1){ out += ch0; continue; }
    const k = idx(K[j % K.length]);
    j++;
    const c = decrypt ? mod(p - k, 26) : mod(p + k, 26);
    out += chr(c);
  }
  return out;
}

// ---------------- AFFINE ----------------
function modInv(a, m){
  // extended euclid
  let t=0, newT=1;
  let r=m, newR=mod(a,m);
  while(newR !== 0){
    const q = Math.floor(r / newR);
    [t, newT] = [newT, t - q*newT];
    [r, newR] = [newR, r - q*newR];
  }
  if(r !== 1) return null;
  return mod(t, m);
}

function affineEncrypt(text, a, b){
  a = Number(a); b = Number(b);
  if(gcd(a,26) !== 1) throw new Error("Nilai a harus coprime dengan 26 (gcd(a,26)=1).");
  let out = "";
  for(const ch0 of (text||"")){
    const ch = ch0.toUpperCase();
    const p = idx(ch);
    if(p === -1){ out += ch0; continue; }
    out += chr(mod(a*p + b, 26));
  }
  return out;
}

function affineDecrypt(text, a, b){
  a = Number(a); b = Number(b);
  if(gcd(a,26) !== 1) throw new Error("Nilai a harus coprime dengan 26 (gcd(a,26)=1).");
  const inv = modInv(a,26);
  if(inv == null) throw new Error("a tidak punya invers modulo 26.");
  let out = "";
  for(const ch0 of (text||"")){
    const ch = ch0.toUpperCase();
    const c = idx(ch);
    if(c === -1){ out += ch0; continue; }
    out += chr(mod(inv*(c - b), 26));
  }
  return out;
}

// ---------------- PLAYFAIR (5x6) ----------------
// Grid 5 rows x 6 cols = 30 cells. Kita isi 26 huruf A-Z + 4 filler placeholder yang tidak dipakai.
function uniqueLettersAZ(s){
  const seen = new Set();
  const out = [];
  for(const ch of toAZUpper(s)){
    if(!seen.has(ch)){ seen.add(ch); out.push(ch); }
  }
  return out;
}

function buildPlayfairGrid(key){
  const base = uniqueLettersAZ(key);
  const used = new Set(base);
  for(const ch of A){
    if(!used.has(ch)){ used.add(ch); base.push(ch); }
  }
  // Tambah 4 placeholder untuk mengisi 30 sel (tidak dipakai saat input A-Z)
  const placeholders = ["0","1","2","3"];
  const grid = base.concat(placeholders);
  // Map posisi huruf A-Z
  const pos = new Map();
  for(let i=0;i<grid.length;i++){
    const ch = grid[i];
    if(ch.length===1 && ch >= "A" && ch <= "Z"){
      pos.set(ch, {r: Math.floor(i/6), c: i%6});
    }
  }
  return {grid, pos};
}

function formatPlayfairTable(grid){
  let s="";
  for(let r=0;r<5;r++){
    const row = [];
    for(let c=0;c<6;c++){
      row.push(grid[r*6+c]);
    }
    s += row.join(" ") + "\n";
  }
  return s.trimEnd();
}

function playfairDigraphs(text, filler="X"){
  const F = toAZUpper(filler)[0] || "X";
  let t = toAZUpper(text);
  // buat pasangan, jika double letter, sisipkan filler
  const pairs = [];
  let i=0;
  while(i < t.length){
    const a = t[i];
    let b = t[i+1];
    if(!b){
      b = F;
      i += 1;
    } else if(a === b){
      b = F;
      i += 1;
    } else {
      i += 2;
    }
    pairs.push([a,b]);
  }
  return pairs;
}

function playfairTransform(text, key, filler="X", decrypt=false){
  const {grid, pos} = buildPlayfairGrid(key);
  const pairs = playfairDigraphs(text, filler);

  function at(r,c){ return grid[mod(r,5)*6 + mod(c,6)]; }

  let out = "";
  for(const [a,b] of pairs){
    const pa = pos.get(a), pb = pos.get(b);
    if(!pa || !pb) continue;

    let ra=pa.r, ca=pa.c, rb=pb.r, cb=pb.c;

    if(ra === rb){
      // sama baris: geser kolom
      const step = decrypt ? -1 : 1;
      out += at(ra, ca + step);
      out += at(rb, cb + step);
    } else if(ca === cb){
      // sama kolom: geser baris
      const step = decrypt ? -1 : 1;
      out += at(ra + step, ca);
      out += at(rb + step, cb);
    } else {
      // persegi panjang
      out += at(ra, cb);
      out += at(rb, ca);
    }
  }
  return out;
}

// ---------------- HILL 2x2 ----------------
function parseHillKey(s){
  // "a b; c d" atau "a,b;c,d"
  const cleaned = (s||"").replace(/,/g," ").replace(/\s+/g," ").trim();
  const parts = cleaned.split(";").map(x=>x.trim()).filter(Boolean);
  if(parts.length !== 2) throw new Error("Format matriks harus: a b; c d");
  const r1 = parts[0].split(" ").filter(Boolean).map(Number);
  const r2 = parts[1].split(" ").filter(Boolean).map(Number);
  if(r1.length !== 2 || r2.length !== 2 || r1.some(isNaN) || r2.some(isNaN)){
    throw new Error("Matriks harus berisi 4 angka: a b; c d");
  }
  return [[mod(r1[0],26), mod(r1[1],26)], [mod(r2[0],26), mod(r2[1],26)]];
}

function det2(K){
  return mod(K[0][0]*K[1][1] - K[0][1]*K[1][0], 26);
}

function inv2(K){
  const d = det2(K);
  const invD = modInv(d,26);
  if(invD == null) throw new Error("det(K) tidak punya invers modulo 26, pilih matriks lain.");
  // inverse: invD * [[d, -b], [-c, a]]
  return [
    [mod(invD * K[1][1], 26), mod(invD * (-K[0][1]), 26)],
    [mod(invD * (-K[1][0]), 26), mod(invD * K[0][0], 26)]
  ];
}

function hillTransform(text, keyStr, pad="X", decrypt=false){
  const K = parseHillKey(keyStr);
  const M = decrypt ? inv2(K) : K;
  const P = toAZUpper(pad)[0] || "X";

  let t = toAZUpper(text);
  if(t.length % 2 === 1) t += P;

  let out = "";
  for(let i=0;i<t.length;i+=2){
    const x1 = idx(t[i]);
    const x2 = idx(t[i+1]);
    const y1 = mod(M[0][0]*x1 + M[0][1]*x2, 26);
    const y2 = mod(M[1][0]*x1 + M[1][1]*x2, 26);
    out += chr(y1) + chr(y2);
  }
  return out;
}

// ---------------- ENIGMA (Simplified) ----------------
// Rotor wirings (Enigma I)
const ROTORS = {
  I:   {w: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notch: "Q"},
  II:  {w: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notch: "E"},
  III: {w: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notch: "V"},
};
const REFLECTOR_B = "YRUHQSLDPXNGOKMIEBFZCWVJAT";

function wiringToMap(w){
  // forward map: index -> index
  const f = [];
  for(let i=0;i<26;i++) f[i] = idx(w[i]);
  // reverse map
  const r = [];
  for(let i=0;i<26;i++) r[f[i]] = i;
  return {f, r};
}

const ROTOR_MAPS = {};
for(const k of Object.keys(ROTORS)){
  ROTOR_MAPS[k] = wiringToMap(ROTORS[k].w);
}
const REF_MAP = wiringToMap(REFLECTOR_B).f;

function parsePlugboard(s){
  const map = new Map();
  const clean = (s||"").toUpperCase().replace(/[^A-Z ]/g," ").replace(/\s+/g," ").trim();
  if(!clean) return map;
  const pairs = clean.split(" ");
  for(const p of pairs){
    if(p.length !== 2) continue;
    const a = p[0], b = p[1];
    if(a === b) continue;
    // jika salah satu sudah dipakai, skip
    if(map.has(a) || map.has(b)) continue;
    map.set(a,b); map.set(b,a);
  }
  return map;
}

function enigmaChar(ch, state, plug){
  // Plugboard in
  let c = plug.get(ch) || ch;

  // Step rotors (with double-stepping)
  // right rotor steps every keypress.
  // middle steps when right at notch; left steps when middle at notch (double-step behavior).
  const rAtNotch = state.posR === state.notchR;
  const mAtNotch = state.posM === state.notchM;

  if(mAtNotch){
    state.posL = chr(idx(state.posL) + 1);
    state.posM = chr(idx(state.posM) + 1);
  } else if(rAtNotch){
    state.posM = chr(idx(state.posM) + 1);
  }
  state.posR = chr(idx(state.posR) + 1);

  // Through rotors forward: R -> M -> L
  let x = idx(c);
  x = rotorForward(x, state.rotorR, state.posR, state.ringR);
  x = rotorForward(x, state.rotorM, state.posM, state.ringM);
  x = rotorForward(x, state.rotorL, state.posL, state.ringL);

  // Reflector
  x = REF_MAP[x];

  // Back through rotors reverse: L -> M -> R
  x = rotorReverse(x, state.rotorL, state.posL, state.ringL);
  x = rotorReverse(x, state.rotorM, state.posM, state.ringM);
  x = rotorReverse(x, state.rotorR, state.posR, state.ringR);

  let out = chr(x);

  // Plugboard out
  out = plug.get(out) || out;
  return out;
}

function rotorShift(posLetter, ring){
  // ring: 1..26, convert to 0..25
  const ring0 = mod(Number(ring) - 1, 26);
  return {pos: idx(posLetter), ring: ring0};
}

function rotorForward(x, rotorName, posLetter, ring){
  const {f} = ROTOR_MAPS[rotorName];
  const {pos, ring: ring0} = rotorShift(posLetter, ring);
  // apply position & ring: (x + pos - ring) -> wiring -> (.. - pos + ring)
  const a = mod(x + pos - ring0, 26);
  const b = f[a];
  return mod(b - pos + ring0, 26);
}

function rotorReverse(x, rotorName, posLetter, ring){
  const {r} = ROTOR_MAPS[rotorName];
  const {pos, ring: ring0} = rotorShift(posLetter, ring);
  const a = mod(x + pos - ring0, 26);
  const b = r[a];
  return mod(b - pos + ring0, 26);
}

function enigmaProcess(text, opts){
  const plug = parsePlugboard(opts.plug);
  const state = {
    rotorL: opts.rotorL,
    rotorM: opts.rotorM,
    rotorR: opts.rotorR,
    ringL: opts.ringL, ringM: opts.ringM, ringR: opts.ringR,
    posL: opts.posL, posM: opts.posM, posR: opts.posR,
    notchL: ROTORS[opts.rotorL].notch,
    notchM: ROTORS[opts.rotorM].notch,
    notchR: ROTORS[opts.rotorR].notch,
  };

  let out = "";
  for(const ch0 of (text||"")){
    const ch = ch0.toUpperCase();
    if(idx(ch) === -1){ out += ch0; continue; }
    out += enigmaChar(ch, state, plug);
  }
  return out;
}

// ---------------- UI wiring ----------------
const algoSel = document.getElementById("algo");

function showPanel(){
  const a = algoSel.value;
  document.querySelectorAll(".panel").forEach(p => {
    p.style.display = (p.dataset.panel === a) ? "block" : "none";
  });
  setStatus("");
}
algoSel.addEventListener("change", showPanel);

document.getElementById("btnEnc").addEventListener("click", ()=>run(false));
document.getElementById("btnDec").addEventListener("click", ()=>run(true));
document.getElementById("btnSwap").addEventListener("click", ()=>{
  const i = document.getElementById("inputText");
  const o = document.getElementById("outputText");
  [i.value, o.value] = [o.value, i.value];
  setStatus("Ditukar.");
});
document.getElementById("btnClear").addEventListener("click", ()=>{
  document.getElementById("inputText").value = "";
  document.getElementById("outputText").value = "";
  setStatus("Dibersihkan.");
});
document.getElementById("btnCopy").addEventListener("click", async ()=>{
  const o = document.getElementById("outputText").value;
  if(!o) return setStatus("Output kosong.");
  await navigator.clipboard.writeText(o);
  setStatus("Output dicopy.");
});

document.getElementById("btnShowPF").addEventListener("click", ()=>{
  try{
    const key = document.getElementById("pfKey").value;
    const {grid} = buildPlayfairGrid(key);
    document.getElementById("pfTable").textContent = formatPlayfairTable(grid);
    setStatus("Tabel Playfair ditampilkan.");
  }catch(e){
    setStatus(e.message, true);
  }
});

function run(decrypt){
  const input = document.getElementById("inputText").value;
  try{
    const algo = algoSel.value;
    let out = "";

    if(algo === "vigenere"){
      const key = document.getElementById("vigKey").value;
      out = vigenereTransform(input, key, decrypt);
    }
    else if(algo === "affine"){
      const a = document.getElementById("affA").value;
      const b = document.getElementById("affB").value;
      out = decrypt ? affineDecrypt(input, a, b) : affineEncrypt(input, a, b);
    }
    else if(algo === "playfair"){
      const key = document.getElementById("pfKey").value;
      const filler = document.getElementById("pfFiller").value || "X";
      out = playfairTransform(input, key, filler, decrypt);
    }
    else if(algo === "hill"){
      const keyStr = document.getElementById("hillKey").value;
      const pad = document.getElementById("hillPad").value || "X";
      out = hillTransform(input, keyStr, pad, decrypt);
    }
    else if(algo === "enigma"){
      // enigma: encrypt/decrypt sama
      const opts = getEnigmaOpts();
      out = enigmaProcess(input, opts);
      if(decrypt) setStatus("Enigma: dekripsi = enkripsi (setelan harus sama).");
    }

    document.getElementById("outputText").value = out;
    if(!decrypt && algoSel.value !== "enigma") setStatus("Enkripsi selesai.");
    if(decrypt && algoSel.value !== "enigma") setStatus("Dekripsi selesai.");
  }catch(e){
    setStatus(e.message, true);
  }
}

// Enigma UI init
function fillRotorSelect(id){
  const sel = document.getElementById(id);
  sel.innerHTML = "";
  for(const name of Object.keys(ROTORS)){
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  }
}

function getEnigmaOpts(){
  const rotorL = document.getElementById("enRotorL").value;
  const rotorM = document.getElementById("enRotorM").value;
  const rotorR = document.getElementById("enRotorR").value;

  const ringL = Number(document.getElementById("enRingL").value);
  const ringM = Number(document.getElementById("enRingM").value);
  const ringR = Number(document.getElementById("enRingR").value);

  const posL = toAZUpper(document.getElementById("enPosL").value)[0] || "A";
  const posM = toAZUpper(document.getElementById("enPosM").value)[0] || "A";
  const posR = toAZUpper(document.getElementById("enPosR").value)[0] || "A";

  const plug = document.getElementById("enPlug").value;

  if(ringL < 1 || ringL > 26 || ringM < 1 || ringM > 26 || ringR < 1 || ringR > 26){
    throw new Error("Ring setting harus 1..26.");
  }

  return { rotorL, rotorM, rotorR, ringL, ringM, ringR, posL, posM, posR, plug };
}

function init(){
  fillRotorSelect("enRotorL");
  fillRotorSelect("enRotorM");
  fillRotorSelect("enRotorR");

  document.getElementById("enRotorL").value = "I";
  document.getElementById("enRotorM").value = "II";
  document.getElementById("enRotorR").value = "III";

  showPanel();
  setStatus("Siap.");
}
init();
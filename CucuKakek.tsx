// Cucu Kakek Salim Bagian 1 — cerita fiksi. LIDI disesuaikan bahasa visual umum animasi kepala-besar
// (tokoh/cerita orisinal). VO Dafa yang sudah dibayar dipakai lagi, offset 0,4 dtk.
import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Vector3 } from "three";
import { CameraRig } from "../../../core/render/Post.tsx";
import { useSoundPlan } from "../../../core/sound/plan.ts";
import { Pasca } from "../pasca.tsx";
import { Stage3D } from "../../../core/film/Stage3D.tsx";
import { projector } from "../../../core/type/project.ts";
import { POSE, Papan, RAUT, Rupa2D, Tokoh, bentuk, bulat, hidup, hitung, urut, urutRaut, type Rupa, type V3 } from "../tokoh.tsx";
import { G, Kotak, Langit, Tabung, azSurya, cel, rng, texButir, texPapan, type Suasana } from "../dunia.tsx";
import { Balon, Chip, Judul, Skin, Teks, alur, useHuruf, voice, type Kunci, type Pt } from "../skin.tsx";

const OFFSET = 0.4;
// phrase starts/ends measured from the recording (vo-analyze), words spread by length inside each phrase
const PHRASES: [string, number, number][] = [
  ["SEJAK BAYI ARKA SUDAH TIDAK PUNYA AYAH DAN IBU", 0.0, 3.39],
  ["ARKA DIBESARKAN KAKEK SALIM DI DESA TERPENCIL DIKELILINGI HUTAN JAUH DARI JALAN RAYA DAN KOTA", 3.87, 10.51],
  ["KAKEK SALIM ADALAH PEMUKA AGAMA YANG DISEGANI", 10.96, 13.64],
  ["DENGAN DOA DAN DZIKIR", 14.09, 15.51],
  ["KAKEK SALIM SERING MENOLONG WARGA YANG DIGANGGU MAKHLUK GAIB", 15.77, 18.72],
  ["DI HUTAN ITU TINGGAL RAJA JIN BERSAMA PUTRINYA NARA", 19.35, 22.9],
  ["RAJA JIN MENGHORMATI KAKEK SALIM DAN MELARANG BANGSANYA MENGGANGGU DESA", 23.33, 27.68],
  ["SEJAK KECIL NARA SERING DATANG BERMAIN DENGAN ARKA", 28.24, 31.44],
  ["TAPI MALAM ITU NARA BERBISIK", 31.94, 33.93],
  ["ARKA", 34.44, 34.9],
  ["BESOK JANGAN IKUT KAKEK KE HUTAN", 35.27, 37.12],
  ["AYAHKU SEDANG MARAH", 37.46, 38.72],
];
const SCRIPT = PHRASES.map((p) => p[0]).join(". ") + ".";
const WORDS = PHRASES.flatMap(([text, a, b]) => {
  const ws = text.split(" ");
  const total = ws.reduce((s, w) => s + w.length + 1, 0);
  let acc = 0;
  return ws.map((w) => {
    const t = OFFSET + a + ((b - a) * acc) / total;
    acc += w.length + 1;
    return { w, t };
  });
});
const S = voice(SCRIPT, WORDS, { duration: OFFSET + 38.72 });
const CAPS = S.caps(3, 24);
export const CUCUKAKEK_SECONDS = 42.8;

const SENJA: Suasana = {
  langit: ["#16223E", "#2C3E66", "#6E5F74"], surya: "#FFC489", kuat: 2.5,
  isi: ["#5A6FA8", "#3A2E2A"], kuatIsi: 0.9, balik: "#8A7A5A", kuatBalik: 0.3,
  kabut: "#26334E", az: -48, el: 26,
};

const ARKA: Rupa = { kulit: "#C98A5B", baju: "#2E7D74", kaki: 0.42, badan: [0.26, 0.36, 0.34], kepala: [0.4, 0.37], rambut: "cepak", warnaRambut: "#241A14", kerah: "#F2D492" };
const NARA: Rupa = { kulit: "#DCC9A3", baju: "#6B4E8E", kaki: 0.44, badan: [0.26, 0.36, 0.36], kepala: [0.38, 0.36], rambut: "belah", warnaRambut: "#2A1E33", rok: "#4A3566" };
const KAKEK: Rupa = { kulit: "#C98A5B", baju: "#3F6B3A", kaki: 0.5, badan: [0.3, 0.42, 0.42], kepala: [0.42, 0.39], rambut: "botak", topi: "peci", warnaTopi: "#1E1E26", kumis: true, kerah: "#EFE3C2" };
const RAJA: Rupa = { kulit: "#6FA05A", baju: "#2F4A2E", kaki: 0.46, badan: [0.3, 0.44, 0.4], kepala: [0.37, 0.35], rambut: "botak", rok: "#22331F", kerah: "#D8A93B" };
const WARGA: Rupa = { kulit: "#B87A4E", baju: "#8A5A3B", kaki: 0.46, badan: [0.28, 0.4, 0.38], kepala: [0.39, 0.36], rambut: "cepak", warnaRambut: "#1E140E", kerah: "#D9C49A" };
const BAYANGAN: Rupa = { kulit: "#23202E", baju: "#17141F", kaki: 0.5, badan: [0.3, 0.46, 0.4], kepala: [0.38, 0.4], rambut: "botak", rok: "#100D16" };

// shot starts follow the phrases (+OFFSET): hook, desa, pemuka agama, doa, menolong, raja jin,
// menghormati, bermain, berbisik, kartu bersambung
const SHOTS: (Kunci & { id: number })[] = [
  { id: 0, a: 0, cam: [0, 0.78, 0, -16, 5, 6.4, 34], ke: [0, 0.78, 0, 8, 4, 5.7, 34] },
  { id: 1, a: 4.27, potong: true, cam: [-0.1, 0.82, 0, 18, 5, 5.8, 32], ke: [-0.1, 0.82, 0, -6, 4, 5.1, 32] },
  { id: 2, a: 11.36, potong: true, cam: [-0.2, 0.85, 0, -14, 6, 5.6, 32], ke: [-0.2, 0.85, 0, 6, 4, 5.0, 32] },
  { id: 3, a: 14.49, potong: true, cam: [0.2, 0.8, 0, 10, 5, 7.8, 34], ke: [0.2, 0.8, 0, -8, 4, 7.0, 32] },
  { id: 4, a: 19.75, potong: true, cam: [0.1, 0.78, -0.3, -12, 6, 7.2, 34], ke: [0.3, 0.78, -0.4, 6, 4, 5.6, 32] },
  { id: 5, a: 23.73, potong: true, cam: [0, 0.82, -0.2, 14, 5, 6.8, 34], ke: [0, 0.82, -0.2, -8, 4, 5.8, 32] },
  { id: 6, a: 28.64, potong: true, cam: [0, 0.75, 0, -18, 6, 6.2, 34], ke: [0, 0.75, 0, 10, 4, 5.4, 32] },
  { id: 7, a: 32.34, potong: true, cam: [0.1, 0.8, -0.2, 8, 4, 6.6, 32], ke: [0.2, 0.8, -0.3, -4, 3, 5.8, 32] },
  { id: 8, a: 39.3, potong: true, cam: [0, 0.8, -0.4, -6, 5, 8.2, 36], ke: [0, 0.8, -0.4, 4, 4, 7.4, 36] },
];
const CAM = alur(SHOTS, CUCUKAKEK_SECONDS);
export const CUCUKAKEK_CUTS = CAM.cuts;

const JANGGUT = bentuk(bulat([[-0.2, 0], [0.2, 0], [0.05, -0.42], [0, -0.5], [-0.05, -0.42]], 0.05, 3), 0.014);
const MAHKOTA = bentuk([[-0.3, 0], [-0.3, 0.22], [-0.15, 0.08], [0, 0.3], [0.15, 0.08], [0.3, 0.22], [0.3, 0]], 0.014);

const Set: React.FC<{ kam: V3; t: number; malam: boolean }> = ({ kam, t, malam }) => {
  const X = useMemo(() => ({
    tanah: cel("#FFFFFF", texButir([26, 26], "#5A4632", 0.2)),
    jalan: cel("#FFFFFF", texButir([8, 20], "#7A5F42", 0.16)),
    bambu: cel("#5E7A4A"), bambu2: cel("#47603A"), ruas: cel("#7A9A5E"),
    pakis: cel("#3E5C3A"), pakis2: cel("#55784A"),
    kayu: cel("#FFFFFF", texPapan([2, 1], "#7A5230", "#4E3319")),
    atap: cel("#4A3826"),
    lampu: cel("#FFE9B0", undefined, { pancar: "#FFC766", kuatPancar: 3 }),
    kunang: cel("#FFE9A0", undefined, { pancar: "#FFD76A", kuatPancar: 2.5 }),
    mata: cel("#FF5A3C", undefined, { pancar: "#FF3B1F", kuatPancar: 4 }),
    bola: cel("#C9553B"),
    cahaya: cel("#FFE9B0", undefined, { pancar: "#FFD98A", kuatPancar: 2 }),
  }), []);
  const bambu = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: 30 }, (_, i) => ({ x: -7 + i * 0.48 + r() * 0.2, z: -4.2 - r() * 3.5, h: 5.5 + r() * 3, rad: 0.08 + r() * 0.05, lean: (r() - 0.5) * 0.05 })).concat(Array.from({ length: 46 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return { x: side * (2.2 + r() * 7), z: -1.5 - r() * 9, h: 5 + r() * 3.5, rad: 0.07 + r() * 0.06, lean: (r() - 0.5) * 0.06 };
    }));
  }, []);
  const pakis = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: 40 }, () => ({ x: (r() - 0.5) * 11, z: -0.8 - r() * 6, s: 0.5 + r() * 0.8, rot: r() * 6.28 }));
  }, []);
  const kunang = useMemo(() => {
    const r = rng(23);
    return Array.from({ length: 16 }, () => ({ x: (r() - 0.5) * 6, y: 0.5 + r() * 1.8, z: -0.5 - r() * 4, f: r() * 6.28 }));
  }, []);
  return (
    <>
      <mesh geometry={G.bidang} material={X.tanah} rotation={[-Math.PI / 2, 0, 0]} scale={[70, 70, 1]} receiveShadow />
      <mesh geometry={G.bidang} material={X.jalan} rotation={[-Math.PI / 2, 0, 0.12]} position={[0, 0.012, -3]} scale={[2.2, 26, 1]} receiveShadow />
      <group position={[-3.4, 0, -5.2]} rotation={[0, 0.35, 0]}>
        <Kotak u={[2.6, 1.7, 0.14]} p={[0, 1.15, 0]} m={X.kayu} garis={0.012} />
        <Kotak u={[3.1, 0.12, 1.7]} p={[0, 2.25, 0.3]} m={X.atap} rot={[0.42, 0, 0]} garis={0.012} />
        {[-1.1, 1.1].map((x) => <Tabung key={x} r={0.07} h={1.1} p={[x, 0.55, 0.5]} m={X.kayu} garis={0.01} />)}
        <Kotak u={[0.5, 0.55, 0.05]} p={[0.55, 1.25, 0.09]} m={X.lampu} />
        <pointLight color="#FFC983" intensity={malam ? 8 : 5} distance={8} decay={1.7} position={[0.55, 1.3, 0.8]} />
      </group>
      {bambu.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation={[0, 0, b.lean]}>
          <Tabung r={b.rad} h={b.h} p={[0, b.h / 2, 0]} m={i % 2 ? X.bambu : X.bambu2} garis={b.z > -5 ? 0.008 : 0} />
          {[0.25, 0.45, 0.65, 0.85].map((k) => (
            <Tabung key={k} r={b.rad * 1.18} h={0.05} p={[0, b.h * k, 0]} m={X.ruas} />
          ))}
        </group>
      ))}
      {pakis.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]} scale={p.s}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} geometry={G.kerucut} material={k % 2 ? X.pakis : X.pakis2}
              position={[Math.cos(k * 1.26) * 0.22, 0.28, Math.sin(k * 1.26) * 0.22]}
              rotation={[Math.sin(k * 1.26) * 0.7, 0, -Math.cos(k * 1.26) * 0.7]} scale={[0.16, 0.65, 0.05]} castShadow />
          ))}
        </group>
      ))}
      {kunang.map((k, i) => (
        <mesh key={i} geometry={G.bola} material={X.kunang}
          position={[k.x + 0.3 * Math.sin(t * 0.7 + k.f), k.y + 0.15 * Math.sin(t * 1.1 + k.f * 2), k.z]}
          scale={0.028 + 0.012 * Math.sin(t * 2.4 + k.f)} />
      ))}
      <Langit s={SENJA} kam={kam} t={t} bintang />
    </>
  );
};

export const CucuKakek: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ready = useHuruf();
  const shot = CAM.at(t), sid = SHOTS[CAM.index(t)].id, kam = shot.pos;
  const surya = azSurya(SENJA);
  const malam = sid >= 7;

  useSoundPlan({
    duration: CUCUKAKEK_SECONDS, place: "alam",
    music: [
      { t: 0, mood: "misteri" }, { t: 11.36, mood: "hangat" }, { t: 19.75, mood: "misteri" },
      { t: 28.64, mood: "tenang" }, { t: 32.34, mood: "tegang" },
    ],
    cues: [
      { t: 0.3, kind: "cap-kata-kunci" },
      ...SHOTS.slice(1).map((s) => ({ t: s.a, kind: "sapuan-pendek" as const, g: -6 })),
      { t: 14.6, kind: "kilau", g: -4 }, { t: 17.5, kind: "lenyap", g: -4 },
      { t: 20.2, kind: "dentum-lembut", g: -3 }, { t: 29.5, kind: "pop", g: -6 },
      { t: 31.9, kind: "menanjak-2-detik", g: -5 }, { t: 37.86, kind: "detak-jantung", g: -6 },
      { t: 39.5, kind: "dentum-keras", g: -4 },
    ],
    seed: 7,
  });

  const posArka: V3 = sid === 0 ? [-0.58, 0, 0] : sid === 1 ? [0.48, 0, 0.1] : sid === 6 ? [-0.72, 0, 0] : sid === 7 ? [-0.42, 0, 0] : sid === 8 ? [-0.55, 0, -0.2] : [-0.95, 0, -0.3];
  const posNara: V3 = sid === 0 ? [0.58, 0, -0.15] : sid === 6 ? [0.72, 0, -0.1] : sid === 7 ? [0.42, 0, -0.1] : sid === 8 ? [0.55, 0, -0.3] : [0.05, 0, -0.35];
  const posKakek: V3 = sid === 5 ? [-0.85, 0, -0.2] : [-0.55, 0, -0.1];
  const posRaja: V3 = sid === 7 || sid === 8 ? [1.05, 0, -1.8] : [0.85, 0, -0.7];
  const mundur = Math.max(0, Math.min(1, (t - 16.2) / 2.4));
  const posBayangan: V3 = [1.15 + mundur * 1.6, 0, -0.9 - mundur * 0.8];

  const hArka = hitung({
    rupa: ARKA, pos: posArka, kam, arah: 1, skala: 0.92,
    pose: hidup(urut(t, [[0, POSE.diri], [1.4, POSE.lambai, 0.3], [2.8, POSE.diri, 0.3], [5.0, POSE.tunjuk, 0.3], [6.4, POSE.diri, 0.3], [12.0, POSE.pikir, 0.35], [15.0, POSE.diri, 0.35], [29.2, POSE.angkat, 0.3], [30.4, POSE.sodor, 0.3], [31.6, POSE.diri, 0.3], [35.6, POSE.kaget, 0.25], [37.0, POSE.diri, 0.4]]), t, 1),
  });
  const hNara = hitung({
    rupa: NARA, pos: posNara, kam, arah: -1, skala: 0.95,
    pose: hidup(urut(t, [[0, POSE.diri], [1.2, POSE.angkat, 0.3], [2.6, POSE.diri, 0.3], [20.4, POSE.lambai, 0.3], [21.8, POSE.diri, 0.3], [29.6, POSE.sodor, 0.3], [30.8, POSE.angkat, 0.3], [32.0, POSE.diri, 0.3], [34.8, POSE.sodor, 0.4], [38.6, POSE.diri, 0.4]]), t, 5),
  });
  const hKakek = hitung({
    rupa: KAKEK, pos: posKakek, kam, arah: 1, skala: 1.05,
    pose: hidup(urut(t, [[0, POSE.diri], [5.2, POSE.tunjukkan, 0.35], [7.0, POSE.lipat, 0.35], [11.8, POSE.hormat, 0.4], [14.6, POSE.lipat, 0.4], [17.0, POSE.sodor, 0.4], [18.8, POSE.diri, 0.4], [24.4, POSE.hormat, 0.4], [26.6, POSE.diri, 0.4]]), t, 3),
  });
  const hRaja = hitung({
    rupa: RAJA, pos: posRaja, kam, arah: -1, skala: sid >= 7 ? 1.15 : 0.85,
    pose: hidup(urut(t, [[0, POSE.pinggang], [20.6, POSE.tunjuk, 0.3], [22.2, POSE.pinggang, 0.35], [24.8, POSE.hormat, 0.4], [26.8, POSE.pinggang, 0.4]]), t, 7),
  });
  const hWarga = hitung({
    rupa: WARGA, pos: [0.55, 0, -0.2], kam, arah: -1, skala: 1.0,
    pose: hidup(urut(t, [[0, POSE.lemas], [16.4, POSE.duduk, 0.5], [18.2, POSE.hormat, 0.4]]), t, 9),
  });
  const hBayangan = hitung({
    rupa: BAYANGAN, pos: posBayangan, kam, arah: -1, skala: 1.05,
    pose: hidup(urut(t, [[0, POSE.lemas], [16.2, POSE.kaget, 0.3]]), t, 11),
  });

  const rautArka = urutRaut(t, [[0, RAUT.sedih], [1.6, RAUT.senang], [4.6, RAUT.ramah], [12.0, RAUT.cemas], [17.0, RAUT.ramah], [29.2, RAUT.senang], [34.8, RAUT.cemas], [37.86, RAUT.kaget]]);
  const rautNara = urutRaut(t, [[0, RAUT.ramah], [1.4, RAUT.senang], [20.4, RAUT.ramah], [29.6, RAUT.senang], [34.4, RAUT.cemas]]);
  const rautKakek = urutRaut(t, [[0, RAUT.yakin], [7.0, RAUT.ramah], [14.6, RAUT.datar], [17.0, RAUT.ramah], [24.4, RAUT.yakin]]);
  const rautRaja = urutRaut(t, [[0, RAUT.datar], [20.6, RAUT.kesal], [24.8, RAUT.ramah], [37.86, RAUT.kesal]]);

  const bolaX = -0.72 + 1.44 * (0.5 - 0.5 * Math.cos((t - 28.64) * 2.4));
  const bolaY = 0.16 + Math.abs(Math.sin((t - 28.64) * 2.4)) * 0.55;
  const cahayaK = sid === 3 ? 0.16 + 0.05 * Math.sin(t * 2.2) : 0;

  return (
    <Stage3D
      background="#16223E"
      overlay={(_k, lay) => {
        const proj = projector(shot, lay.w, lay.h);
        const P = (w: V3): Pt => proj(new Vector3(w[0], w[1], w[2]));
        const kepalaNara = P(hNara.kepalaDunia);
        const kepalaRaja = P(hRaja.kepalaDunia);
        return (
          <Skin>
            <Judul baris={["ANAK INI DITEMANI", "*PUTRI JIN*", "SEJAK BAYI"]} t={t} a={0.1} b={2.9} lay={lay} />
            <Chip teks="CERITA FIKSI" di={[lay.w / 2, 110]} t={t} a={0.1} b={6} warna="#EFE3C2" />
            {sid === 4 || sid === 5 ? <Chip teks="RAJA JIN" di={[Math.max(280, Math.min(lay.w - 280, kepalaRaja[0])), Math.max(320, kepalaRaja[1] - 400)]} t={t} a={20.0} b={28.64} warna="#B7D98A" /> : null}
            {sid === 7 ? <Chip teks="NARA BERBISIK" di={[Math.max(340, Math.min(lay.w - 340, kepalaNara[0])), Math.max(320, kepalaNara[1] - 420)]} t={t} a={32.5} b={35.4} warna="#D9C7F2" /> : null}
            <Balon teks="AYAHKU SEDANG MARAH…" ke={kepalaNara} di={[lay.w / 2, 560]} t={t} a={37.86} b={39.25} />
            {t < 39.3 ? <Teks caps={CAPS} t={t} lay={lay} kunci={["arka", "kakek", "salim", "hutan", "nara", "marah"]} /> : null}
            <Judul baris={["BERSAMBUNG", "*BAGIAN 2*", "Kakek Masuk Hutan"]} t={t} a={39.45} b={CUCUKAKEK_SECONDS} lay={lay} />
            <Chip teks="IKUT ATAU JANGAN?" di={[lay.w / 2, 1450]} t={t} a={40.1} b={CUCUKAKEK_SECONDS} warna="#FFB38A" />
          </Skin>
        );
      }}
    >
      {ready ? (
        <>
          <Set kam={kam} t={t} malam={malam} />
          {sid === 3 ? (
            <>
              <Tokoh h={hBayangan} raut={RAUT.kaget} t={t} benih={11} surya={surya} />
              <Tokoh h={hWarga} raut={t < 16.4 ? RAUT.cemas : RAUT.ramah} t={t} benih={9} surya={surya} />
              <mesh geometry={G.bola} position={[hKakek.kepalaDunia[0] + 0.42, 0.95, 0.15]} scale={cahayaK}>
                <meshBasicMaterial color="#FFE9B0" transparent opacity={0.35} />
              </mesh>
              <pointLight color="#FFD98A" intensity={6} distance={6} decay={1.8} position={[hKakek.kepalaDunia[0] + 0.35, 1.2, 0.4]} />
            </>
          ) : null}
          {sid !== 1 && sid !== 2 && sid !== 3 ? <Tokoh h={hNara} raut={rautNara} t={t} benih={5} surya={surya} /> : null}
          {sid === 1 || sid === 2 || sid === 3 || sid === 5 ? (
            <>
              <Tokoh h={hKakek} raut={rautKakek} t={t} benih={3} surya={surya} />
              <Papan pos={[hKakek.kepalaDunia[0], hKakek.kepalaDunia[1] - 0.4, hKakek.kepalaDunia[2]]} kam={kam} skala={0.72}>
                <Rupa2D {...JANGGUT} warna="#F4EFE2" z={0.02} />
              </Papan>
            </>
          ) : null}
          {sid === 4 || sid === 5 || sid === 7 || sid === 8 ? (
            <>
              <Tokoh h={hRaja} raut={rautRaja} t={t} benih={7} surya={surya} />
              <Papan pos={[hRaja.kepalaDunia[0], hRaja.kepalaDunia[1] + 0.32, hRaja.kepalaDunia[2]]} kam={kam} skala={sid >= 7 ? 1.05 : 0.85}>
                <Rupa2D {...MAHKOTA} warna="#D8A93B" z={0.02} />
              </Papan>
              {sid >= 7 ? [-0.14, 0.14].map((dx) => (
                <mesh key={dx} geometry={G.bola} position={[hRaja.kepalaDunia[0] + dx, hRaja.kepalaDunia[1] + 0.02, hRaja.kepalaDunia[2] + 0.3]} scale={0.045 + 0.008 * Math.sin(t * 3)}>
                  <meshBasicMaterial color="#FF4A2E" />
                </mesh>
              )) : null}
            </>
          ) : null}
          {sid === 6 ? (
            <mesh geometry={G.bola} position={[bolaX, bolaY, -0.05]} scale={0.16} castShadow>
              <meshStandardMaterial color="#C9553B" roughness={0.8} />
            </mesh>
          ) : null}
          {sid !== 2 && sid !== 3 && sid !== 4 && sid !== 5 ? <Tokoh h={hArka} raut={rautArka} t={t} benih={1} surya={surya} /> : null}
          {sid === 1 ? <Tokoh h={hArka} raut={rautArka} t={t} benih={1} surya={surya} /> : null}
          <CameraRig shot={shot} near={0.3} far={900} />
          <Pasca shot={shot} frame={frame} />
        </>
      ) : null}
    </Stage3D>
  );
};

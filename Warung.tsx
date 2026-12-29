// LIDI look test — "Utang es teh" (a made-up skit, not a true story): Pak Darto orders iced tea at Bu Sri's stall and
// pays "tomorrow", every day. Four shots: arrive → the glass changes hands → "besok ya" → Bu Sri and her pile of bills.
// Copy the STRUCTURE (script → anchors T → shots → who does what → overlay), never the subject.

import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Vector3 } from "three";
import { ease, mix, remap } from "../../../core/motion/easing.ts";
import { CameraRig } from "../../../core/render/Post.tsx";
import { Pasca } from "../pasca.tsx";
import { Stage3D } from "../../../core/film/Stage3D.tsx";
import { projector } from "../../../core/type/project.ts";
import { Bag, G_BULAT, POSE, Papan, RAUT, RUPA, Rupa2D, TINTA, Tokoh, bentuk, bulat, campur, cat, hidup, hitung, jalan, ngomong, pita, urut, urutRaut, type Pose, type V3 } from "../tokoh.tsx";
import { G, Kotak, Langit, Pohon, Rumah, SUASANA, Tabung, Tiang, azSurya, cel, rng, texButir, texDinding, texGaris, texKemasan, texPapan, texPaving, texTulisan, useBahan } from "../dunia.tsx";
import { Balon, Chip, GarisFokus, HURUF, Judul, Skin, Teks, alur, useHuruf, voice, win, type Kunci, type Pt } from "../skin.tsx";

// ---- the script is the clock -----------------------------------------------------------------------------------------------
const SCRIPT = `Tiap sore, Pak Darto pesan es teh di warung Bu Sri. Dan tiap sore juga, bayarnya besok. Sudah tiga tahun.`;
const S = voice(SCRIPT, null);
const CAPS = S.caps(2, 15);
const at = (frasa: string) => Math.round(S.at(frasa) * 30) / 30;
const T = { pesan: at("Pak Darto pesan"), warung: at("di warung"), dan: at("Dan tiap"), besok: at("bayarnya besok"), tiga: at("Sudah tiga") };
export const WARUNG_SECONDS = Math.round((S.end + 1.5) * 10) / 10;

// ---- where things are ------------------------------------------------------------------------------------------------------
const MEJA = 0.88; // the counter top
const DARTO: V3 = [-1.4, 0, -0.5], SRI: V3 = [-0.15, 0, -1.15];
const G0: V3 = [-0.3, MEJA, -0.5], G1: V3 = [-0.72, MEJA, -0.5]; // the glass: where it starts, where it is handed over
const PEGANG = 0.09; // the hand holds the glass this far above its base
const GESER0 = T.warung + 0.1, GESER1 = T.warung + 0.6, AMBIL = GESER1 + 0.3;
const SAMPAI = T.pesan + 0.4; // Pak Darto reaches the counter

const SHOTS: (Kunci & { id: "datang" | "pesan" | "besok" | "tiga" })[] = [
  { id: "datang", a: 0, cam: [0.45, 2.15, -0.6, -20, 4, 13.4, 34], ke: [0.3, 1.95, -0.6, -11, 3, 11.0, 34] },
  { id: "pesan", a: T.warung - 0.15, cam: [-0.95, 1.2, -0.7, 6, 6, 8.6, 28], ke: [-0.95, 1.2, -0.7, 11, 5, 7.8, 28] },
  { id: "besok", a: T.dan, cam: [-1.36, 1.18, -0.5, -22, -3, 4.7, 30], ke: [-1.36, 1.22, -0.5, -14, -4, 4.15, 30] },
  { id: "tiga", a: T.tiga - 0.1, cam: [-0.4, 1.2, -1.15, 14, 4, 6.4, 30], ke: [-0.37, 1.22, -1.15, 11, 3, 3.9, 30], kejut: true },
];
const CAM = alur(SHOTS, WARUNG_SECONDS);
export const WARUNG_CUTS = CAM.cuts;

// ---- drawn props -----------------------------------------------------------------------------------------------------------
const GELAS = bentuk(bulat([[-0.044, 0], [0.044, 0], [0.058, 0.2], [-0.058, 0.2]], 0.012, 3), 0.011);
const TEH = bentuk([[-0.041, 0.012], [0.041, 0.012], [0.053, 0.155], [-0.053, 0.155]], 0);
const ES = bentuk(bulat([[-0.017, -0.017], [0.017, -0.017], [0.017, 0.017], [-0.017, 0.017]], 0.005, 2), 0.006);
const SEDOTAN = pita([[0.012, 0.06], [0.05, 0.27], [0.085, 0.285]], 0.014);
const Gelas: React.FC = () => (
  <>
    <Rupa2D {...GELAS} warna="#DFF4FB" z={0} />
    <Bag g={TEH.isi} m={cat("#C7762A")} p={[0, 0, 0.003]} muka />
    <Bag g={SEDOTAN} m={cat("#E5483A")} p={[0, 0, 0.004]} />
    <Rupa2D {...ES} warna="#FFFFFF" z={0.005} p={[-0.014, 0.13]} r={0.3} muka />
    <Rupa2D {...ES} warna="#FFFFFF" z={0.005} p={[0.02, 0.105]} r={-0.4} muka />
  </>
);
const KERTAS = bentuk(bulat([[-0.11, -0.15], [0.11, -0.15], [0.11, 0.15], [-0.11, 0.15]], 0.012, 2), 0.011);
const TULIS = [0.08, 0.035, -0.01, -0.055].map((y, i) => pita([[-0.075, y], [i === 3 ? 0.01 : 0.075, y]], 0.012));
const CAP = pita([[-0.07, -0.105], [0.07, -0.105]], 0.03);
/** a thick pile of unpaid bills */
const Bon: React.FC = () => (
  <>
    {[4, 3, 2, 1, 0].map((i) => <Rupa2D key={i} {...KERTAS} warna={i ? "#F1E6C9" : "#FFFBEF"} z={0.002 * (4 - i) * 3} p={[i * 0.014 - 0.02, 0.16 + i * 0.012]} r={-0.06 + i * 0.05} />)}
    <group position={[-0.02, 0.16, 0.03]} rotation={[0, 0, -0.06]}>
      {TULIS.map((g, i) => <Bag key={i} g={g} m={cat(TINTA)} muka />)}
      <Bag g={CAP} m={cat("#E5483A")} muka />
    </group>
  </>
);

// ---- the stall and its street ----------------------------------------------------------------------------------------------
const Set: React.FC<{ kam: V3; t: number }> = ({ kam, t }) => {
  const B = useBahan();
  const X = useMemo(() => ({
    paving: cel("#FFFFFF", texPaving([13, 13])), kayu: cel("#FFFFFF", texPapan([1.6, 1])), kayuGelap: cel("#FFFFFF", texPapan([1, 2], "#8A5730", "#5A3516")), meja: cel("#FFFFFF", texButir([3, 1], "#EBCF9A", 0.08), { kasar: 0.55 }),
    tenda: cel("#FFFFFF", texGaris([7, 1])), dinding: cel("#FFFFFF", texDinding("#F1DDB6", { keramik: "#7FBDB0", seed: 8 })), samping: cel("#FFFFFF", texDinding("#EBD3A8", { seed: 9 })), rak: cel("#FFFFFF", texPapan([2, 0.3], "#B4763E")),
    papan: (() => { const m = cel("#FFFFFF", texTulisan("WARUNG BU SRI", { font: HURUF })); m.emissive.set("#FFFFFF"); m.emissiveMap = m.map; m.emissiveIntensity = 0.38; return m; })(),
    bohlam: cel("#FFE9B0", undefined, { pancar: "#FFD27A", kuatPancar: 3 }),
    harga: cel("#FFFFFF", texTulisan("ES TEH 3RB", { font: HURUF, latar: "#FFF6E2", w: 512, h: 256, ukuran: 104 })),
    toples: cel("#CFE6EC", undefined, { kasar: 0.2 }), tutup: cel("#D9523F", undefined, { kasar: 0.4 }), tali: cel("#6B5B4B"),
    warna: ["#D9534A", "#E9B949", "#4A86C5", "#58A873", "#E08A5B", "#9A6BB8", "#F4EEDD"].map((c) => cel(c, texKemasan(), { kasar: 0.6 })),
  }), []);
  const dagangan = useMemo(() => { const r = rng(5); return Array.from({ length: 22 }, (_, i) => ({ x: -0.85 + (i % 11) * 0.25 + r() * 0.04, baris: i < 11 ? 0 : 1, w: 0.14 + r() * 0.07, h: 0.18 + r() * 0.16, c: Math.floor(r() * 6) })); }, []);
  const renteng = useMemo(() => { const r = rng(11); return Array.from({ length: 6 }, (_, i) => ({ x: -0.75 + i * 0.47, n: 3 + Math.floor(r() * 2), c: Math.floor(r() * 6), f: r() * 6 })); }, []);
  return (
    <>
      {/* ground */}
      <mesh geometry={G.bidang} material={X.paving} rotation={[-Math.PI / 2, 0, 0]} scale={[52, 52, 1]} receiveShadow />
      <mesh geometry={G.bidang} material={B.rumput} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -45]} scale={[260, 70, 1]} receiveShadow />
      <Kotak u={[80, 0.14, 0.3]} p={[0, 0.07, 3.1]} m={B.kerb} bayang={false} />
      <mesh geometry={G.bidang} material={B.aspal} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 16]} scale={[260, 25.5, 1]} receiveShadow />
      {[-12, -8, -4, 0, 4, 8, 12].map((x) => <mesh key={x} geometry={G.bidang} material={B.marka} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, 6.2]} scale={[1.8, 0.16, 1]} />)}
      {/* the stall */}
      <Kotak u={[3.5, 2.5, 0.12]} p={[0.4, 1.25, -2.05]} m={X.dinding} garis={0.011} />
      <Kotak u={[0.12, 2.5, 1.4]} p={[2.1, 1.25, -1.4]} m={X.samping} garis={0.011} />
      <Kotak u={[2.6, 0.82, 0.6]} p={[0.4, 0.41, -0.5]} m={X.kayu} garis={0.011} />
      <Kotak u={[2.78, 0.06, 0.74]} p={[0.4, 0.85, -0.5]} m={X.meja} garis={0.01} />
      {[1.32, 1.86].map((y) => <Kotak key={y} u={[3.0, 0.05, 0.3]} p={[0.45, y, -1.84]} m={X.rak} garis={0.009} />)}
      {dagangan.map((d, i) => <Kotak key={i} u={[d.w, d.h, 0.14]} p={[d.x + 0.15, (d.baris ? 1.885 : 1.345) + d.h / 2, -1.84]} m={X.warna[d.c]} garis={0.01} />)}
      <Tabung r={0.05} h={2.5} p={[2.05, 1.25, -0.02]} m={X.kayuGelap} garis={0.009} />
      <Tabung r={0.05} h={2.5} p={[-1.3, 1.25, -1.95]} m={X.kayuGelap} garis={0.009} />
      <Kotak u={[3.7, 0.1, 2.3]} p={[0.4, 2.55, -1.0]} m={X.kayuGelap} garis={0.011} />
      <Kotak u={[3.7, 0.05, 1.15]} p={[0.4, 2.42, 0.62]} m={X.tenda} rot={[0.3, 0, 0]} garis={0.01} />
      <Kotak u={[2.7, 0.62, 0.07]} p={[0.4, 3.02, 0.02]} m={X.papan} />
      <Kotak u={[0.62, 0.34, 0.04]} p={[1.55, 1.18, -0.16]} m={X.harga} rot={[-0.12, 0, 0]} />
      {/* a bulb under the roof: warm light on the shelves and on whoever stands at the counter */}
      <Kotak u={[0.012, 0.3, 0.012]} p={[0.4, 2.35, -0.9]} m={X.tali} bayang={false} />
      <mesh geometry={G.bola} material={X.bohlam} position={[0.4, 2.16, -0.9]} scale={0.07} />
      <pointLight color="#FFC983" intensity={6.5} distance={6} decay={1.6} position={[0.4, 2.1, -0.9]} />
      {/* strings of sachets, swaying */}
      {renteng.map((r, i) => (
        <group key={i} position={[r.x + 0.2, 2.42, -0.05]} rotation={[0, 0, 0.035 * Math.sin(t * 1.3 + r.f)]}>
          <Kotak u={[0.012, r.n * 0.15 + 0.06, 0.012]} p={[0, -(r.n * 0.15 + 0.06) / 2, 0]} m={X.tali} bayang={false} />
          {Array.from({ length: r.n }, (_, k) => <Kotak key={k} u={[0.13, 0.12, 0.016]} p={[0, -0.12 - k * 0.15, 0]} m={X.warna[(r.c + k) % 6]} garis={0.008} bayang={false} />)}
        </group>
      ))}
      {/* jars on the counter */}
      {[0.75, 1.08, 1.4].map((x, i) => (
        <group key={x} position={[x, MEJA, -0.52]}>
          <Tabung r={0.12} h={0.28} p={[0, 0.14, 0]} m={X.toples} garis={0.01} />
          <Tabung r={0.1} h={0.16} p={[0, 0.1, 0]} m={X.warna[[4, 1, 6][i]]} />
          <Tabung r={0.13} h={0.05} p={[0, 0.3, 0]} m={X.tutup} garis={0.01} />
        </group>
      ))}
      {/* a bench */}
      <Kotak u={[1.5, 0.07, 0.36]} p={[2.2, 0.46, 1.0]} m={X.kayu} garis={0.01} />
      {[1.6, 2.8].map((x) => <Kotak key={x} u={[0.08, 0.44, 0.3]} p={[x, 0.22, 1.0]} m={X.kayuGelap} garis={0.009} />)}
      {/* the neighbourhood */}
      {[[-13, -11, 0], [-6.5, -10.2, 1], [7.2, -10.6, 2], [13.8, -11.2, 3], [-18, -19, 4], [-9, -20, 2], [0.5, -21, 0], [9.5, -19.5, 1], [19, -20.5, 3]].map(([x, z, c], i) => <Rumah key={i} p={[x, 0, z]} B={B} warna={c} u={[5 + (i % 3) * 0.6, 3 + (i % 2) * 0.5, 5]} />)}
      {[[-3.6, -4.6, 1.15], [4.9, -5.2, 1.3], [-9.8, -6.0, 1.0], [10.6, -6.4, 1.2], [-16, -8, 1.3], [17, -9, 1.1], [3.2, -14, 1.4], [-4, -15, 1.2]].map(([x, z, s], i) => <Pohon key={i} p={[x, 0, z]} B={B} s={s} garis={i < 2 ? 0.02 : 0} />)}
      <Tiang p={[-3.0, 0, -2.6]} B={B} />
      <Tiang p={[11, 0, -2.9]} B={B} />
      <Langit s={SUASANA.sore} kam={kam} t={t} />
    </>
  );
};

export const Warung: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ready = useHuruf();
  const shot = CAM.at(t), sid = SHOTS[CAM.index(t)].id, kam = shot.pos;
  const surya = azSurya(SUASANA.sore);

  // ---- Pak Darto ----
  const kJalan = ease.inOut(remap(t, 0.1, SAMPAI)), xDarto = mix(-4.6, DARTO[0], kJalan);
  const sisaJalan = 1 - ease.inOut(remap(kJalan, 0.78, 1));
  const kRaihD = ease.inOut(remap(t, GESER1 - 0.2, AMBIL)) * (1 - ease.inOut(remap(t, AMBIL + 0.05, AMBIL + 0.4)));
  const goyang: Pose = { ...POSE.dadah, blk: [POSE.dadah.blk[0] + 0.06 * Math.sin(t * 11), POSE.dadah.blk[1], 0] };
  const poseD = hidup(campur(jalan((xDarto + 4.6), sisaJalan), urut(t, [
    [0, POSE.diri], [SAMPAI - 0.15, POSE.lambai, 0.3], [GESER0, POSE.sodor, 0.35], [AMBIL + 0.05, POSE.angkatGelas, 0.4],
    [T.dan + 0.25, POSE.minum, 0.35], [T.besok - 0.15, goyang, 0.3],
  ]), 1 - sisaJalan), t, 1);
  const rautD = urutRaut(t, [[0, RAUT.ramah], [SAMPAI - 0.1, RAUT.senang], [GESER0, RAUT.ramah], [AMBIL, RAUT.senang], [T.dan + 0.2, RAUT.licik], [T.besok + 0.9, RAUT.senang]]);
  const hD = hitung({ rupa: RUPA.bapak, pos: [xDarto, 0, DARTO[2]], kam, arah: 1, pose: poseD, raih: { dpn: [[G1[0], G1[1] + PEGANG, G1[2]], kRaihD] } });

  // ---- Bu Sri ----
  const xGelas = mix(G0[0], G1[0], ease.inOut(remap(t, GESER0, GESER1)));
  const kRaihS = 1 - ease.inOut(remap(t, GESER1 + 0.05, GESER1 + 0.4));
  const poseS = hidup(urut(t, [[0, POSE.pinggang], [GESER1 + 0.1, POSE.pinggang], [T.besok + 0.3, POSE.lipat, 0.35], [T.tiga - 0.05, POSE.tunjukkan, 0.3]]), t, 3);
  const rautS = urutRaut(t, [[0, RAUT.ramah], [GESER0, RAUT.senang], [GESER1 + 0.3, RAUT.ramah], [T.besok + 0.2, RAUT.datar], [T.tiga - 0.05, RAUT.kesal]]);
  const hS = hitung({ rupa: RUPA.ibu, pos: SRI, kam, arah: -1, pose: poseS, raih: { dpn: [[xGelas, MEJA + PEGANG, G0[2]], kRaihS], blk: [[0.2, MEJA + 0.04, -0.62], t < T.besok + 0.3 ? 1 : 1 - ease.inOut(remap(t, T.besok + 0.3, T.besok + 0.6))] } });

  // the glass: on the counter under her hand, then in his
  const keKam = (() => { const dx = kam[0] - DARTO[0], dz = kam[2] - DARTO[2], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l] as const; })();
  const gelasDi: V3 = t < AMBIL ? [xGelas, MEJA, G0[2]] : [hD.tangan.dpn[0], hD.tangan.dpn[1] - PEGANG, hD.tangan.dpn[2]];
  const gelasPos: V3 = [gelasDi[0] - keKam[0] * 0.012, gelasDi[1], gelasDi[2] - keKam[1] * 0.012];
  const miringGelas = t > T.dan + 0.25 && t < T.besok - 0.15 ? -0.5 * Math.sin(Math.PI * remap(t, T.dan + 0.25, T.besok - 0.15)) : 0;

  return (
    <Stage3D
      background="#A9CDEE"
      overlay={(_k, lay) => {
        const proj = projector(shot, lay.w, lay.h);
        const P = (w: V3): Pt => proj(new Vector3(w[0], w[1], w[2]));
        const kepalaD = P(hD.kepalaDunia), kepalaS = P(hS.kepalaDunia), bon = P(hS.tangan.dpn);
        return (
          <Skin>
            <GarisFokus o={sid === "tiga" ? win(t, T.tiga - 0.1, T.tiga + 0.75, 0.12) : 0} t={t} lay={lay} pusat={kepalaS} />
            <Judul baris={["UTANG ES TEH", "*3 TAHUN*"]} t={t} a={0.12} b={T.warung - 0.2} lay={lay} />
            {sid === "besok" ? <Balon teks="Besok ya, Bu!" ke={[kepalaD[0] + 60, kepalaD[1] - 150]} di={[lay.w / 2 + 110, kepalaD[1] - 400]} t={t} a={T.besok - 0.05} b={T.tiga - 0.12} /> : null}
            {sid === "tiga" ? <Chip teks="BON KE-1.095" di={[Math.max(310, Math.min(lay.w - 310, bon[0] + 30)), bon[1] - 450]} t={t} a={T.tiga + 0.35} b={WARUNG_SECONDS + 1} /> : null}
            <Teks caps={CAPS} t={t} lay={lay} kunci={["besok", "tiga", "tahun"]} />
          </Skin>
        );
      }}
    >
      {ready ? (
        <>
          <Set kam={kam} t={t} />
          <Tokoh h={hS} raut={rautS} t={t} benih={3} surya={surya} pegang={t >= T.tiga - 0.1 ? { dpn: <Bon /> } : undefined} />
          <Tokoh h={hD} raut={rautD} t={t} benih={1} surya={surya} bicara={ngomong(t, T.besok - 0.05, T.besok + 0.95, 1)} />
          <Papan pos={gelasPos} kam={kam} surya={surya}><group rotation={[0, 0, miringGelas]}><Gelas /></group></Papan>
          <CameraRig shot={shot} near={0.3} far={900} />
          <Pasca shot={shot} frame={frame} />
        </>
      ) : null}
    </Stage3D>
  );
};

// keep the circle import used by kits that extend this file with round props
export const _BULAT = G_BULAT;

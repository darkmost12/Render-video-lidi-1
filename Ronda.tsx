// LIDI look test 2 — "Ronda" (a made-up skit): Bayu keeps the night watch "so the kampung is safe", and is the one who
// sleeps best. A night set: a cool moon, one warm bulb in the watch post, lit windows, a torch at the end.
// It shares nothing with the Warung test but the kit: other people, other place, other light.

import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { DoubleSide, MeshBasicMaterial, Vector3 } from "three";
import { ease, mix, remap } from "../../../core/motion/easing.ts";
import { CameraRig } from "../../../core/render/Post.tsx";
import { Pasca } from "../pasca.tsx";
import { Stage3D } from "../../../core/film/Stage3D.tsx";
import { projector } from "../../../core/type/project.ts";
import { Bag, G_BULAT, POSE, RAUT, RUPA, Rupa2D, TINTA, Tokoh, bentuk, bulat, campur, cat, hidup, hitung, jalan, ngomong, poli, urut, urutRaut, type Pose, type V3 } from "../tokoh.tsx";
import { G, Kotak, Langit, Pohon, Rumah, SUASANA, Tabung, Tiang, azSurya, cel, texButir, texGenteng, texPapan, texPaving, texTulisan, useBahan } from "../dunia.tsx";
import { Balon, Chip, GarisFokus, HURUF, Judul, KUNING, Skin, Teks, alur, useHuruf, voice, win, type Kunci, type Pt } from "../skin.tsx";

const SCRIPT = `Jam dua malam, Bayu jaga ronda. Katanya, biar kampung aman. Padahal yang paling nyenyak tidurnya, ya dia.`;
const S = voice(SCRIPT, null);
const CAPS = S.caps(2, 15);
const at = (frasa: string) => Math.round(S.at(frasa) * 30) / 30;
const T = { katanya: at("Katanya"), padahal: at("Padahal yang"), nyenyak: at("nyenyak"), dia: at("ya dia") };
export const RONDA_SECONDS = Math.round((S.end + 1.6) * 10) / 10;

// ---- where things are ------------------------------------------------------------------------------------------------------
const LANTAI = 0.57; // the post's floor
const KENT: V3 = [-1.15, 1.5, -0.4]; // the kentongan (slit drum)
const A: V3 = [-1.95, 0, -0.4], DUDUK: V3 = [0.35, 0, -0.22], RT: V3 = [1.8, 0, -0.08];
const PUKUL = [0.5, 0.92, 1.34]; // the three knocks
const SOROT = T.dia - 0.15; // the torch comes on

const SHOTS: (Kunci & { id: "malam" | "katanya" | "tidur" | "ketahuan" })[] = [
  { id: "malam", a: 0, cam: [-0.35, 1.95, -1.0, 16, 4, 14.2, 34], ke: [-0.3, 1.8, -1.0, 9, 3, 12.2, 34] },
  { id: "katanya", a: T.katanya - 0.1, cam: [-1.7, 1.25, -0.4, -16, -3, 5.0, 30], ke: [-1.7, 1.27, -0.4, -9, -3, 4.5, 30] },
  { id: "tidur", potong: true, a: T.padahal, cam: [0.95, 1.25, -0.8, 5, 5, 8.6, 30], ke: [0.95, 1.22, -0.8, 10, 4, 7.7, 30] },
  { id: "ketahuan", a: T.dia - 0.05, cam: [0.7, 1.2, -0.3, -3, 3, 6.2, 30], ke: [0.42, 1.22, -0.22, -7, 2, 3.5, 30], kejut: true },
];
const CAM = alur(SHOTS, RONDA_SECONDS);
export const RONDA_CUTS = CAM.cuts;

// ---- drawn props -----------------------------------------------------------------------------------------------------------
const TONGKAT = bentuk(bulat([[-0.03, -0.02], [0.32, -0.006], [0.32, 0.032], [-0.03, 0.02]], 0.012, 3), 0.01);
const BADAN_SENTER = bentuk(bulat([[-0.07, -0.028], [0.1, -0.028], [0.15, -0.05], [0.15, 0.05], [0.1, 0.028], [-0.07, 0.028]], 0.008, 2), 0.01);
const G_SOROT = poli([[0.15, -0.04], [1.5, -0.42], [1.5, 0.42], [0.15, 0.04]]);
const M_SOROT = new MeshBasicMaterial({ color: "#FFE9A3", transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide, fog: false });
const Senter: React.FC<{ nyala: number }> = ({ nyala }) => (
  <group scale={[-1, 1, 1]} rotation={[0, 0, -0.06]}>
    {nyala > 0.02 ? <Bag g={G_SOROT} m={M_SOROT} p={[0, 0, -0.004]} s={[nyala, 1]} muka /> : null}
    <Rupa2D {...BADAN_SENTER} warna="#D9523F" z={0} />
    <Bag g={G_BULAT} m={cat(nyala > 0.02 ? "#FFF3B8" : "#8C93A8")} p={[0.15, 0, 0.004]} s={[0.014, 0.042]} muka />
  </group>
);
const M_BULAN = new MeshBasicMaterial({ color: "#FFF4C8", fog: false });
const M_SINAR = new MeshBasicMaterial({ color: "#BFD0FF", fog: false, transparent: true, opacity: 0.16, depthWrite: false });

// ---- the watch post and its street -----------------------------------------------------------------------------------------
const Set: React.FC<{ kam: V3; t: number; sorot: number }> = ({ kam, t, sorot }) => {
  const B = useBahan(true);
  const X = useMemo(() => ({
    paving: cel("#FFFFFF", texPaving([13, 13], "#CDB893", "#93805F")), kayu: cel("#FFFFFF", texPapan([1.4, 1])), papanLantai: cel("#FFFFFF", texPapan([1, 2.2], "#B98450")),
    kayuGelap: cel("#FFFFFF", texPapan([1, 2], "#8A5730", "#5A3516")), atap: cel("#FFFFFF", texGenteng([5, 2])),
    papan: (() => { const m = cel("#FFFFFF", texTulisan("POS RONDA RT 03", { font: HURUF, latar: "#F4EEDD", ukuran: 118 })); m.emissive.set("#FFFFFF"); m.emissiveMap = m.map; m.emissiveIntensity = 0.7; return m; })(),
    bohlam: cel("#FFE9B0", undefined, { pancar: "#FFD27A", kuatPancar: 4 }), tali: cel("#6B5B4B"), celah: cel("#3A2414"),
    termos: cel("#D9523F", undefined, { kasar: 0.35 }), putih: cel("#F4EEDD"), bantal: cel("#4A86C5"), radio: cel("#3F4560"), lampuJalan: cel("#FFF0C0", undefined, { pancar: "#FFE2A0", kuatPancar: 3 }),
    tanah: cel("#FFFFFF", texButir([30, 30], "#6FA259", 0.16)),
  }), []);
  const ayun = PUKUL.reduce((a, h) => (t > h ? a + 0.13 * Math.exp(-(t - h) * 4.5) * Math.sin((t - h) * 17) : a), 0);
  return (
    <>
      <mesh geometry={G.bidang} material={X.paving} rotation={[-Math.PI / 2, 0, 0]} scale={[52, 52, 1]} receiveShadow />
      <mesh geometry={G.bidang} material={X.tanah} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -45]} scale={[260, 70, 1]} receiveShadow />
      <Kotak u={[80, 0.14, 0.3]} p={[0, 0.07, 3.1]} m={B.kerb} bayang={false} />
      <mesh geometry={G.bidang} material={B.aspal} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 16]} scale={[260, 25.5, 1]} receiveShadow />
      {/* the post: a raised floor, four posts, a plank back, a tiled gable roof */}
      <Kotak u={[2.8, 0.14, 1.8]} p={[0.6, LANTAI - 0.07, -1.2]} m={X.papanLantai} garis={0.011} />
      {[[-0.6, -0.5], [1.8, -0.5], [-0.6, -1.9], [1.8, -1.9]].map(([x, z], i) => <Kotak key={i} u={[0.16, LANTAI - 0.14, 0.16]} p={[x, (LANTAI - 0.14) / 2, z]} m={X.kayuGelap} />)}
      {[[-0.7, -0.4], [1.9, -0.4], [-0.7, -2.0], [1.9, -2.0]].map(([x, z], i) => <Tabung key={i} r={0.055} h={2.0} p={[x, LANTAI + 1.0, z]} m={X.kayuGelap} garis={0.009} />)}
      <Kotak u={[2.6, 1.0, 0.06]} p={[0.6, LANTAI + 0.5, -2.0]} m={X.kayu} garis={0.01} />
      {[-0.7, 1.9].map((x) => <Kotak key={x} u={[0.06, 0.1, 1.6]} p={[x, LANTAI + 0.62, -1.2]} m={X.kayuGelap} garis={0.009} />)}
      <Kotak u={[3.4, 0.07, 1.42]} p={[0.6, 2.86, -0.6]} m={X.atap} rot={[0.5, 0, 0]} garis={0.011} />
      <Kotak u={[3.4, 0.07, 1.42]} p={[0.6, 2.86, -1.8]} m={X.atap} rot={[-0.5, 0, 0]} garis={0.011} />
      <Kotak u={[2.9, 0.1, 0.1]} p={[0.6, 2.56, -0.4]} m={X.kayuGelap} garis={0.009} />
      <Kotak u={[2.1, 0.4, 0.05]} p={[0.6, 2.3, -0.36]} m={X.papan} />
      {/* the bulb */}
      <Kotak u={[0.012, 0.42, 0.012]} p={[0.6, 2.62, -1.1]} m={X.tali} bayang={false} />
      <mesh geometry={G.bola} material={X.bohlam} position={[0.6, 2.38, -1.1]} scale={0.075} />
      <pointLight color="#FFC27A" intensity={16} distance={11} decay={1.5} position={[0.6, 2.25, -1.0]} castShadow={false} />
      {/* what a night watch keeps around */}
      <Tabung r={0.075} h={0.32} p={[1.55, LANTAI + 0.16, -1.5]} m={X.termos} garis={0.008} />
      <Tabung r={0.05} h={0.07} p={[1.55, LANTAI + 0.355, -1.5]} m={X.putih} garis={0.008} />
      <Tabung r={0.045} h={0.1} p={[1.3, LANTAI + 0.05, -1.35]} m={X.putih} garis={0.008} />
      <Kotak u={[0.5, 0.14, 0.34]} p={[-0.25, LANTAI + 0.07, -1.6]} m={X.bantal} garis={0.009} />
      <Kotak u={[0.34, 0.2, 0.12]} p={[1.0, LANTAI + 0.1, -1.82]} m={X.radio} garis={0.009} />
      <Kotak u={[0.012, 0.3, 0.012]} p={[1.13, LANTAI + 0.34, -1.82]} m={X.tali} rot={[0, 0, -0.3]} bayang={false} />
      {/* the kentongan on its arm */}
      <Kotak u={[0.62, 0.06, 0.06]} p={[-0.98, 2.05, -0.4]} m={X.kayuGelap} garis={0.009} />
      <group position={[KENT[0], 2.02, KENT[2]]} rotation={[0, 0, ayun]}>
        <Kotak u={[0.012, 0.26, 0.012]} p={[0, -0.13, 0]} m={X.tali} bayang={false} />
        <Tabung r={0.1} h={0.56} p={[0, KENT[1] - 2.02, 0]} m={X.kayu} garis={0.01} />
        <Kotak u={[0.035, 0.36, 0.03]} p={[0, KENT[1] - 2.02, 0.095]} m={X.celah} bayang={false} />
      </group>
      {/* the kampung asleep */}
      {[[-12.5, -11, 0], [-6, -10.2, 1], [7.6, -10.6, 2], [14, -11.2, 3], [-18, -19, 4], [-9, -20, 2], [0.5, -21, 0], [9.5, -19.5, 1], [19, -20.5, 3]].map(([x, z, c], i) => <Rumah key={i} p={[x, 0, z]} B={B} warna={c} u={[5 + (i % 3) * 0.6, 3 + (i % 2) * 0.5, 5]} />)}
      {[[-4.4, -4.8, 1.2], [5.2, -5.2, 1.3], [-9.8, -6.0, 1.0], [10.6, -6.4, 1.2], [-16, -8, 1.3], [17, -9, 1.1], [3.2, -14, 1.4]].map(([x, z, s], i) => <Pohon key={i} p={[x, 0, z]} B={B} s={s} />)}
      <Tiang p={[4.6, 0, -2.4]} B={B} />
      <mesh geometry={G.bola} material={X.lampuJalan} position={[4.82, 5.1, -2.4]} scale={0.16} />
      <pointLight color="#FFE0A0" intensity={30} distance={16} decay={1.6} position={[4.9, 4.9, -2.2]} />
      {/* the torch, when it finds him */}
      {sorot > 0.02 ? <pointLight color="#FFF0B8" intensity={7 * sorot} distance={5} decay={1.4} position={[0.7, 1.3, 0.5]} /> : null}
      {/* the moon */}
      <mesh geometry={G_BULAT} material={M_SINAR} position={[-17, 30, -110]} scale={7} />
      <mesh geometry={G_BULAT} material={M_BULAN} position={[-17, 30, -109]} scale={3.6} />
      <Langit s={SUASANA.malam} kam={kam} t={t} awan={false} bintang />
    </>
  );
};

export const Ronda: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ready = useHuruf();
  const shot = CAM.at(t), sid = SHOTS[CAM.index(t)].id, kam = shot.pos;
  const surya = azSurya(SUASANA.malam);
  const tidur = t >= T.padahal, sorot = ease.out(remap(t, SOROT, SOROT + 0.12));

  // ---- Bayu ----
  const kPukul = PUKUL.reduce((a, h) => Math.max(a, t < h ? ease.in(remap(t, h - 0.13, h)) : 1 - ease.out(remap(t, h, h + 0.22))), 0);
  const kagetDuduk: Pose = { ...POSE.kaget, turun: 0.1, lompat: 0.04, kaki: POSE.duduk.kaki };
  const poseB = hidup(tidur
    ? urut(t, [[0, POSE.tidur], [T.dia + 0.08, kagetDuduk, 0.2]])
    : urut(t, [[0, POSE.ayun], [PUKUL[2] + 0.3, POSE.diri, 0.3], [T.katanya, POSE.hormat, 0.28], [T.katanya + 1.0, POSE.pinggang, 0.3]]), t, 2);
  const ngantuk = tidur && t < T.dia ? 0.03 * Math.sin(t * 1.6) : 0;
  const rautB = tidur ? urutRaut(t, [[0, RAUT.tidur], [T.dia + 0.08, { ...RAUT.kaget, keringat: 1 }, 0.1]]) : urutRaut(t, [[0, RAUT.ramah], [T.katanya - 0.05, RAUT.yakin]]);
  const hB = hitung({
    rupa: RUPA.pemuda, pos: tidur ? DUDUK : A, kam, arah: 1,
    pose: { ...poseB, kepala: [poseB.kepala[0], poseB.kepala[1] + ngantuk, poseB.kepala[2] + ngantuk * 2] },
    raih: tidur ? undefined : { dpn: [[KENT[0] - 0.42, KENT[1] - 0.02, KENT[2] + 0.03], kPukul] },
  });

  // ---- Pak RT ----
  const kMasuk = ease.out(remap(t, T.nyenyak - 0.5, T.dia - 0.3)), xRT = mix(4.6, RT[0], kMasuk), sisa = 1 - ease.inOut(remap(kMasuk, 0.75, 1));
  const poseR = hidup(campur(jalan(4.6 - xRT, sisa), POSE.senter, 1 - sisa * 0.75), t, 5);
  const rautR = urutRaut(t, [[0, RAUT.netral], [T.dia - 0.1, RAUT.datar]]);
  const hR = hitung({ rupa: RUPA.bapak, pos: [xRT, 0, RT[2]], kam, arah: -1, pose: poseR });

  return (
    <Stage3D
      background="#1B2760"
      overlay={(_k, lay) => {
        const proj = projector(shot, lay.w, lay.h);
        const P = (w: V3): Pt => proj(new Vector3(w[0], w[1], w[2]));
        const kepalaB = P(hB.kepalaDunia), kent = P(KENT);
        return (
          <Skin>
            <GarisFokus o={sid === "ketahuan" ? win(t, T.dia - 0.05, T.dia + 0.8, 0.12) : 0} t={t} lay={lay} pusat={kepalaB} />
            <Judul baris={["RONDA MALAM", "*JAM 2 MALAM*"]} t={t} a={0.12} b={T.katanya - 0.25} lay={lay} />
            {sid === "malam" ? PUKUL.map((h, i) => <Chip key={i} teks="TOK!" di={[kent[0] + 150 - i * 40, kent[1] - 60 - i * 70]} t={t} a={h} b={h + 0.34} warna="#FFFFFF" putar={-8 + i * 9} />) : null}
            {sid === "katanya" ? <Balon teks="Biar aman!" ke={[kepalaB[0] + 70, kepalaB[1] - 150]} di={[lay.w / 2 + 120, kepalaB[1] - 400]} t={t} a={T.katanya + 0.1} b={T.padahal - 0.1} /> : null}
            {sid === "tidur" ? <Chip teks="30 MENIT KEMUDIAN" di={[lay.w / 2, 330]} t={t} a={T.padahal + 0.05} b={T.padahal + 1.5} putar={-2} /> : null}
            {tidur && t < T.dia ? [0, 1, 2].map((i) => {
              const u = (t * 0.55 + i / 3) % 1;
              return <div key={i} style={{ position: "absolute", left: kepalaB[0] + 70 + u * 110, top: kepalaB[1] - 130 - u * 190, fontWeight: 800, fontSize: 44 + u * 46, color: "#fff", WebkitTextStroke: `10px ${TINTA}`, paintOrder: "stroke fill", opacity: Math.min(1, u * 5) * (1 - u) * 1.6, transform: `rotate(${-10 + u * 24}deg)` }}>Z</div>;
            }) : null}
            {sid === "ketahuan" ? <Chip teks="KETAHUAN!" di={[lay.w / 2 + 40, kepalaB[1] - 430]} t={t} a={T.dia + 0.3} b={RONDA_SECONDS + 1} warna={KUNING} /> : null}
            <Teks caps={CAPS} t={t} lay={lay} kunci={["aman", "nyenyak", "dia"]} />
          </Skin>
        );
      }}
    >
      {ready ? (
        <>
          <Set kam={kam} t={t} sorot={sorot} />
          <Tokoh h={hB} raut={rautB} t={t} benih={2} surya={surya} rona={tidur ? (sorot > 0.5 ? "#FFFFFF" : "#DCCBBB") : "#F3E3CE"}
            bicara={ngomong(t, T.katanya + 0.1, T.katanya + 0.95, 2)} pegang={tidur || t > PUKUL[2] + 0.5 ? undefined : { dpn: <Rupa2D {...TONGKAT} warna="#B98450" z={0} /> }} />
          {t > T.nyenyak - 0.5 ? <Tokoh h={hR} raut={rautR} t={t} benih={5} surya={surya} rona={mix(0, 1, kMasuk) > 0.6 ? "#C9C3D6" : "#9FACDD"} pegang={{ dpn: <Senter nyala={sorot} /> }} /> : null}
          <CameraRig shot={shot} near={0.3} far={900} />
          <Pasca shot={shot} frame={frame} />
        </>
      ) : null}
    </Stage3D>
  );
};

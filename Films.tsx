// LIDI kit — registers the example films (new-project.mjs adds <LidiFilms /> to src/Root.tsx).
// Register your own film the same way: a Preview (540 × 960 @ 30), a Final (1080 × 1920 @ 60) and a Blur
// (1080 × 1920 @ 240: scripts/lidi-blur.mjs averages four of its frames into each delivered frame = motion blur).
import React from "react";
import { Composition } from "remotion";
import { PRESETS } from "../../core/film/frame.ts";
import { Warung, WARUNG_SECONDS } from "./example/Warung.tsx";
import { Ronda, RONDA_SECONDS } from "./example/Ronda.tsx";
import { CucuKakek, CUCUKAKEK_SECONDS } from "./cucu-kakek/CucuKakek.tsx";

const { preview, final } = PRESETS;
const FILMS: [string, React.FC, number][] = [["Warung", Warung, WARUNG_SECONDS], ["Ronda", Ronda, RONDA_SECONDS], ["CucuKakek", CucuKakek, CUCUKAKEK_SECONDS]];

export const LidiFilms: React.FC = () => (
  <>
    {FILMS.map(([id, C, s]) => (
      <React.Fragment key={id}>
        <Composition id={`${id}Preview`} component={C} durationInFrames={Math.round(s * preview.fps)} fps={preview.fps} width={preview.width} height={preview.height} />
        <Composition id={`${id}Final`} component={C} durationInFrames={Math.round(s * final.fps)} fps={final.fps} width={final.width} height={final.height} />
        <Composition id={`${id}Blur`} component={C} durationInFrames={Math.round(s * 240)} fps={240} width={final.width} height={final.height} />
      </React.Fragment>
    ))}
  </>
);

import { Composition } from "remotion";
import { Offangle, DURATION, FPS } from "./Video";

export const RemotionRoot: React.FC = () => {
  return <Composition id="Offangle" component={Offangle} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />;
};

/**
 * Animated Fluent Emoji from github.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis
 * Use `hover` mode to play only on hover (static until interaction).
 */

const BASE = "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis";

// Verified paths from the repo tree
export const EMOJI = {
  wave: "Hand%20gestures/Waving%20Hand.png",
  sparkles: "Activities/Sparkles.png",
  rocket: "Travel%20and%20places/Rocket.png",
  partyPopper: "Activities/Party%20Popper.png",
  sunrise: "Travel%20and%20places/Sunrise.png",
  sunriseMountain: "Travel%20and%20places/Sunrise%20Over%20Mountains.png",
  bell: "Objects/Bell.png",
  bellWithSlash: "Objects/Bell%20with%20Slash.png",
  fire: "Travel%20and%20places/Fire.png",
  bullseye: "Activities/Bullseye.png",
  checkMark: "Symbols/Check%20Mark%20Button.png",
  crossMark: "Symbols/Cross%20Mark.png",
  thumbsUp: "Hand%20gestures/Thumbs%20Up.png",
  clap: "Hand%20gestures/Clapping%20Hands.png",
  muscle: "Hand%20gestures/Flexed%20Biceps.png",
  chart: "Objects/Chart%20Increasing.png",
  inbox: "Objects/Inbox%20Tray.png",
  memo: "Objects/Memo.png",
  hourglass: "Travel%20and%20places/Hourglass%20Not%20Done.png",
  hourglassDone: "Travel%20and%20places/Hourglass%20Done.png",
  mailbox: "Objects/Open%20Mailbox%20with%20Raised%20Flag.png",
  star: "Travel%20and%20places/Glowing%20Star.png",
  brain: "Hand%20gestures/Brain.png",
  lightBulb: "Objects/Light%20Bulb.png",
  warning: "Symbols/Warning.png",
  calendar: "Objects/Spiral%20Calendar.png",
  clipboard: "Objects/Clipboard.png",
  coffee: "Food/Hot%20Beverage.png",
  handshake: "Hand%20gestures/Handshake.png",
  eyes: "Hand%20gestures/Eyes.png",
  magnifying: "Objects/Magnifying%20Glass%20Tilted%20Left.png",
  hundred: "Smilies/Hundred%20Points.png",
  heart: "Smilies/Red%20Heart.png",
  heartFire: "Smilies/Heart%20on%20Fire.png",
  moon: "Travel%20and%20places/Full%20Moon.png",
  moonFace: "Travel%20and%20places/Full%20Moon%20Face.png",
  lock: "Objects/Locked.png",
  folder: "Objects/File%20Folder.png",
  folderOpen: "Objects/Open%20File%20Folder.png",
  briefcase: "Objects/Briefcase.png",
  people: "People%20with%20activities/People%20Holding%20Hands%20Light%20Skin%20Tone.png",
  gear: "Objects/Gear.png",
  robot: "Smilies/Robot.png",
  smile: "Smilies/Smiling%20Face%20with%20Smiling%20Eyes.png",
  smileHearts: "Smilies/Smiling%20Face%20with%20Hearts.png",
  cool: "Smilies/Smiling%20Face%20with%20Sunglasses.png",
  sun: "Travel%20and%20places/Sun.png",
  sunFace: "Travel%20and%20places/Sun%20with%20Face.png",
  crescentMoon: "Travel%20and%20places/Crescent%20Moon.png",
  worried: "Smilies/Worried%20Face.png",
  // Mood scale 1-5 (matched visual style)
  moodTired: "Smilies/Tired%20Face.png",
  moodFrown: "Smilies/Slightly%20Frowning%20Face.png",
  moodNeutral: "Smilies/Neutral%20Face.png",
  moodSmileSlight: "Smilies/Slightly%20Smiling%20Face.png",
  moodSmile: "Smilies/Smiling%20Face%20with%20Smiling%20Eyes.png",
  moodBeaming: "Smilies/Beaming%20Face%20with%20Smiling%20Eyes.png",
  moodStarStruck: "Smilies/Star-Struck.png",
  fireworks: "Activities/Fireworks.png",
  firecracker: "Activities/Firecracker.png",
} as const;

export type EmojiName = keyof typeof EMOJI;

type Props = {
  name: EmojiName;
  size?: number;
  className?: string;
  /** "auto" = always play, "hover" = subtle pulse on parent hover */
  mode?: "auto" | "hover";
  alt?: string;
};

export function Emoji({ name, size = 20, className = "", mode = "auto", alt }: Props) {
  const src = `${BASE}/${EMOJI[name]}`;
  const base = "inline-block select-none align-[-0.125em] shrink-0";
  const motion =
    mode === "hover"
      ? "opacity-80 transition-all duration-300 group-hover:opacity-100 group-hover:scale-110"
      : "";
  return (
    <img
      src={src}
      alt={alt ?? name}
      width={size}
      height={size}
      className={`${base} ${motion} ${className}`}
      loading="lazy"
      draggable={false}
    />
  );
}

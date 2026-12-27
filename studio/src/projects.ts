import {projectSchema, type Project} from './schema';

// Setiap fail dalam projects/ muncul secara automatik sebagai satu video.
declare const require: {context: (dir: string, deep: boolean, re: RegExp) => {keys: () => string[]; (key: string): unknown}};
const ctx = require.context('../projects', false, /\.json$/);

export const projects: Record<string, Project> = Object.fromEntries(
  ctx.keys().map((k) => [k.replace('./', '').replace('.json', ''), projectSchema.parse(ctx(k))]),
);

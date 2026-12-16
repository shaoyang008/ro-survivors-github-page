import { createClassPool } from "../registry/index.js";
import { thiefClass } from "./class.js";

export const createPool = native => createClassPool(thiefClass, native.skills);

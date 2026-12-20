import { industries, regions } from "../seed-data/taxonomy.js";
import { slugify } from "../src/services/slug.js";

export const taxonomySlugs = {
  industries: industries.map(slugify),
  regions: regions.map(slugify),
};

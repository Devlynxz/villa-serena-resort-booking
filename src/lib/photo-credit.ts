// Demo photos whose license (CC BY-SA 4.0) asks for the photographer's name beside them.
// The rest need no credit (public/demo/CREDITS.md), and an owner's uploads never get one.

export interface PhotoCredit {
  author: string;
  source: string;
}

export const PHOTO_LICENSE = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" } as const;

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

const CREDITS: Readonly<Record<string, PhotoCredit>> = {
  "/demo/resort/mount-makiling.jpg": { author: "JHSolis", source: commons("Mount_Makiling.jpg") },
  "/demo/resort/laguna-de-bay.jpg": { author: "Suiem", source: commons("Into_the_orange_waters.jpg") },
  "/demo/resort/rizal-shrine.jpg": { author: "RaywollesenFortes", source: commons("Rizal_Shrine_Calamba.jpg") },
  "/demo/resort/pagsanjan-falls.jpg": { author: "Kathleen Mae Tugano", source: commons("Pagsanjan_Falls_-_Pagsanjan,_Laguna_1.jpg") },
};

export function photoCredit(url: string | null | undefined): PhotoCredit | null {
  return (url && Object.hasOwn(CREDITS, url) && CREDITS[url]) || null;
}

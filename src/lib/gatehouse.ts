// Off unless the site is built with NEXT_PUBLIC_GATEHOUSE=on. While off, no page calls the new Convex
// functions, so this code can be live before they are deployed.
export const GATEHOUSE = process.env.NEXT_PUBLIC_GATEHOUSE === "on";

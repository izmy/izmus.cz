export const POSTS_PER_PAGE = 10;
export const listingUrl = (page: number) => page === 1 ? '/' : `/strana/${page}/`;

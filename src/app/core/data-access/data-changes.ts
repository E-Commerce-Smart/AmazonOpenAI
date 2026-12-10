// OWNER: Wadea (wadea) — every repository announces here which collection it just changed (create, update, delete).
// Anything that must stay in step with the data (like the cart badge in the header) listens instead of asking every page to tell it.
import { Subject } from 'rxjs';

/** Emits the collection name, e.g. 'carts', after a write succeeded. */
export const dataChanges = new Subject<string>();

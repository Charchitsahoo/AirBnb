// Loaded by every page. Each part looks for its own elements and does nothing if there are none.
import { setUpDialogs } from "./dialogs.js";
import { setUpForms } from "./forms.js";
import { setUpImages } from "./images.js";
import { setUpListingPreview } from "./listing-preview.js";
import { setUpMenus } from "./menus.js";
import { setUpPayment } from "./payment.js";
import { setUpPhotoForms } from "./photo-forms.js";
import { setUpPhotoViewer } from "./photo-viewer.js";
import { setUpTrips } from "./trip.js";

setUpImages();
setUpMenus();
setUpDialogs(); // before the forms, so that a delete button asks first
setUpForms();
setUpTrips();
setUpPayment();
setUpListingPreview(); // before the photos, so that it hears about the first change
setUpPhotoForms();
setUpPhotoViewer();

// OWNER: Wadea (wadea) — the one door to the Aramex delivery module (#32, built by Alaa).
// A shop page may not import another feature folder (RULES §2), so the shop imports the delivery parts from here:
//   import { DeliveryChoiceComponent, orderWeightKg } from '@shared/delivery';
// This file only re-exports. The prices, the fake tracking number and the two components stay in Alaa's module.
export { DeliveryChoiceComponent } from '../../features/advanced/aramex-shipping/components/delivery-choice.component';
export { ShipmentTrackingComponent } from '../../features/advanced/aramex-shipping/components/shipment-tracking.component';
export { buildShipment, orderWeightKg, type DeliveryChoice, type Shipment } from '../../features/advanced/aramex-shipping/aramex-shipping.logic';

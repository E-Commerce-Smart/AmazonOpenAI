// The one door to the Aramex delivery module (#32).
// Features do not import each other, so the shop imports the delivery parts from here:
//   import { DeliveryChoiceComponent, orderWeightKg } from '@shared/delivery';
// This file only re-exports. The prices, the fake tracking number and the two components stay in the delivery module.
export { DeliveryChoiceComponent } from '../../features/advanced/aramex-shipping/components/delivery-choice.component';
export { ShipmentTrackingComponent } from '../../features/advanced/aramex-shipping/components/shipment-tracking.component';
export { buildShipment, orderWeightKg, type DeliveryChoice, type Shipment } from '../../features/advanced/aramex-shipping/aramex-shipping.logic';

// Checking a delivery address and previewing the delivery fee. Plain functions.
// The server checks the address again and calculates the real fee; this is for quick feedback.
import type { DeliveryAddress, SavedAddress, StoreSettings } from '../types/order';

export type AddressErrors = Partial<Record<keyof DeliveryAddress, string>>;

// Same rule as the server: "+880 1712-345678" and "01712345678" are the same number.
export const normalisePhone = (value: string) => value.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');

export const emptyAddress: DeliveryAddress = { fullName: '', phone: '', district: '', area: '', addressLine: '', note: '' };

// A saved address as form values (drops _id / isDefault; the form wants '' instead of null).
export const fromSaved = ({ fullName, phone, district, area, addressLine, note }: SavedAddress): DeliveryAddress => ({
  fullName, phone, district, area, addressLine, note: note ?? '',
});

// What we send to the server: trimmed, phone in local form, empty note -> null.
export const cleanAddress = (a: DeliveryAddress): DeliveryAddress => ({
  fullName: a.fullName.trim(),
  phone: normalisePhone(a.phone),
  district: a.district,
  area: a.area.trim(),
  addressLine: a.addressLine.trim(),
  note: a.note?.trim() || null,
});

export const checkAddress = (a: DeliveryAddress): AddressErrors => {
  const errors: AddressErrors = {};
  if (a.fullName.length < 2) errors.fullName = 'Name is required';
  if (!/^01[3-9]\d{8}$/.test(normalisePhone(a.phone))) {
    errors.phone = 'Enter a valid Bangladeshi mobile number, e.g. 01712345678';
  }
  if (!a.district) errors.district = 'Choose a district from the list';
  if (a.area.length < 2) errors.area = 'Area / thana is required';
  if (a.addressLine.length < 3) errors.addressLine = 'Address is required';
  return errors;
};

export const deliveryFee = ({ shipping }: StoreSettings, district: string, itemsPrice: number) => {
  const { insideDhakaFee, outsideDhakaFee, freeShippingThreshold } = shipping;
  if (freeShippingThreshold !== null && itemsPrice >= freeShippingThreshold) return 0;
  return district === 'Dhaka' ? insideDhakaFee : outsideDhakaFee;
};

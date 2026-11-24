import { describe, expect, it } from "vitest";
import { compareRooms, describeRoomListing, filterOf, floorLabel, listingStateOf } from "./roomListingState";

const listing = (status: string) => ({ id: "l1", title: "Tin", rentalPrice: 3_000_000, deposit: 3_000_000, status });

describe("room listing state", () => {
  it("maps each listing status to what the landlord sees and can do next", () => {
    expect(describeRoomListing("r1", listing("PUBLISHED"))).toMatchObject({ label: "Đang hiển thị", action: { label: "Xem tin", href: "/phong-tro/l1" } });
    expect(describeRoomListing("r1", listing("REJECTED"))).toMatchObject({ label: "Bị từ chối", action: { href: "/dang-tin?edit=l1" } });
    expect(describeRoomListing("r1", listing("EXPIRED")).action.href).toBe("/quan-ly/tin-dang");
  });

  it("offers to post a listing for a room that has none, with the room preselected", () => {
    expect(describeRoomListing("r1", null)).toMatchObject({ state: "NONE", label: "Chưa đăng tin", action: { label: "Đăng tin", href: "/dang-tin?room=r1" } });
  });

  it("groups the states the landlord has to act on", () => {
    expect(["REJECTED", "HIDDEN", "EXPIRED", "DRAFT"].map((s) => filterOf(listingStateOf(listing(s))))).toEqual(
      Array(4).fill("NEEDS_ACTION"),
    );
    expect(filterOf(listingStateOf(listing("PENDING")))).toBe("PENDING");
    expect(filterOf(listingStateOf(undefined))).toBe("NONE");
  });

  it("orders rooms by floor, then by room number as numbers", () => {
    const rooms = [
      { floor: 2, code: "201" },
      { floor: 1, code: "10" },
      { floor: 1, code: "2" },
      { floor: 0, code: "G1" },
    ];
    expect(rooms.sort(compareRooms).map((room) => room.code)).toEqual(["G1", "2", "10", "201"]);
    expect(floorLabel(0)).toBe("Tầng trệt");
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryChipsBar, CategorySection } from "./CategoryPanels";

afterEach(cleanup);

const options = [
  { key: "dairy", name: "Dairy", count: 4 },
  { key: "meat", name: "Meat", count: 2 },
];

describe.each([
  ["CategorySection", CategorySection],
  ["CategoryChipsBar", CategoryChipsBar],
])("%s", (_name, Panel) => {
  const setup = (extra: Record<string, any> = {}) => {
    const onSelectCategory = vi.fn();
    const setCategorySearch = vi.fn();
    render(
      <Panel
        categorySearch=""
        setCategorySearch={setCategorySearch}
        categoryOptions={options}
        selectedCategory=""
        onSelectCategory={onSelectCategory}
        totalCount={6}
        {...extra}
      />,
    );
    return { onSelectCategory, setCategorySearch };
  };

  it("lists All Items and every category", () => {
    setup();
    expect(screen.getByText("All Items")).toBeTruthy();
    expect(screen.getByText("Dairy")).toBeTruthy();
    expect(screen.getByText("Meat")).toBeTruthy();
  });

  it("selects a category, and All Items clears the choice", () => {
    const { onSelectCategory } = setup({ selectedCategory: "dairy" });
    fireEvent.click(screen.getByText("Meat"));
    fireEvent.click(screen.getByText("All Items"));
    expect(onSelectCategory.mock.calls).toEqual([["meat"], [""]]);
  });

  it("hides categories that do not match the search and reports typing", () => {
    setup({ categorySearch: " me " });
    expect(screen.queryByText("Dairy")).toBeNull();
    expect(screen.getByText("Meat")).toBeTruthy();
    const { setCategorySearch } = setup();
    fireEvent.change(screen.getAllByPlaceholderText("Search category...").at(-1)!, { target: { value: "d" } });
    expect(setCategorySearch).toHaveBeenCalledWith("d");
  });
});

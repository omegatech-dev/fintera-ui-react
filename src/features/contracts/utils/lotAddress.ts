const MANZANA = "manzana";

const isWhitespace = (char: string): boolean => char !== "" && char.trim() === "";

const matchesManzanaAt = (value: string, index: number): boolean => {
  for (let offset = 0; offset < MANZANA.length; offset += 1) {
    if (value.charAt(index + offset).toLowerCase() !== MANZANA.charAt(offset)) {
      return false;
    }
  }
  return true;
};

const removeManzanaSegments = (value: string): string => {
  const parts: string[] = [];
  let cursor = 0;
  let searchFrom = 0;
  while (searchFrom + MANZANA.length <= value.length) {
    let manzanaIndex = searchFrom;
    while (
      manzanaIndex + MANZANA.length <= value.length &&
      !matchesManzanaAt(value, manzanaIndex)
    ) {
      manzanaIndex += 1;
    }
    if (manzanaIndex + MANZANA.length > value.length) break;

    let start = manzanaIndex;
    while (start > cursor && isWhitespace(value.charAt(start - 1))) start -= 1;
    if (start > cursor && value.charAt(start - 1) === ",") start -= 1;

    const after = manzanaIndex + MANZANA.length;
    let segmentEnd = after;
    while (segmentEnd < value.length && value.charAt(segmentEnd) !== ",") {
      segmentEnd += 1;
    }
    if (
      after < value.length &&
      isWhitespace(value.charAt(after)) &&
      segmentEnd - after >= 2
    ) {
      parts.push(value.slice(cursor, start));
      cursor = segmentEnd;
      searchFrom = segmentEnd;
      continue;
    }
    searchFrom = manzanaIndex + 1;
  }
  parts.push(value.slice(cursor));
  return parts.join("");
};

const collapseCommaGroup = (group: string): string => {
  let commaCount = 0;
  let lastComma = -1;
  for (let index = 0; index < group.length; index += 1) {
    if (group.charAt(index) === ",") {
      commaCount += 1;
      lastComma = index;
    }
  }
  if (commaCount < 2) return group;

  let output = ",".repeat(Math.floor(commaCount / 2));
  if (commaCount % 2 === 1) {
    let previousComma = lastComma - 1;
    while (previousComma >= 0 && group.charAt(previousComma) !== ",") {
      previousComma -= 1;
    }
    output += `${group.slice(previousComma + 1, lastComma)},`;
  }
  return output + group.slice(lastComma + 1);
};

const collapseRepeatedCommas = (value: string): string => {
  const parts: string[] = [];
  let index = 0;
  while (index < value.length) {
    const char = value.charAt(index);
    if (char !== "," && !isWhitespace(char)) {
      parts.push(char);
      index += 1;
      continue;
    }
    let end = index;
    while (end < value.length) {
      const current = value.charAt(end);
      if (current !== "," && !isWhitespace(current)) break;
      end += 1;
    }
    parts.push(collapseCommaGroup(value.slice(index, end)));
    index = end;
  }
  return parts.join("");
};

const trimEdgeCommas = (value: string): string => {
  let start = 0;
  let end = value.length;
  if (value.charAt(0) === ",") {
    start = 1;
    while (start < end && isWhitespace(value.charAt(start))) start += 1;
  }
  let trailing = end;
  while (trailing > start && isWhitespace(value.charAt(trailing - 1))) {
    trailing -= 1;
  }
  if (trailing > start && value.charAt(trailing - 1) === ",") {
    end = trailing - 1;
  }
  return value.slice(start, end);
};

export const stripManzana = (address: unknown): string =>
  trimEdgeCommas(
    collapseRepeatedCommas(removeManzanaSegments(String(address || "")))
  ).trim();

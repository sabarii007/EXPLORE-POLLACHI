package com.pollachi.api;

import com.fasterxml.jackson.databind.JsonNode;

/** Same shape the frontend already uses: { key, page, data } */
public record PlaceDto(String key, String page, JsonNode data) {}

package com.pollachi.api;

import com.fasterxml.jackson.databind.JsonNode;

public record PlaceDto(String key, String page, JsonNode data, String status, String owner) {}

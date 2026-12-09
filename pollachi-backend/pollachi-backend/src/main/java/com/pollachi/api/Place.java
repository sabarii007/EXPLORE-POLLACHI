package com.pollachi.api;

import jakarta.persistence.*;

/** One row per place. "data" holds the whole place object (name, image, facilities...) as JSON text. */
@Entity
@Table(name = "places")
public class Place {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "place_key", unique = true, nullable = false, length = 100)
    private String key;

    @Column(length = 100)
    private String page;

    @Column(columnDefinition = "LONGTEXT")
    private String data;

    public Long getId() { return id; }
    public String getKey() { return key; }
    public void setKey(String key) { this.key = key; }
    public String getPage() { return page; }
    public void setPage(String page) { this.page = page; }
    public String getData() { return data; }
    public void setData(String data) { this.data = data; }
}

package com.pollachi.api;

import jakarta.persistence.*;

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

    @Column(length = 20)
    private String status;

    @Column(length = 50)
    private String owner;

    public Long getId() { return id; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getOwner() { return owner; }
    public void setOwner(String owner) { this.owner = owner; }
    public String getKey() { return key; }
    public void setKey(String key) { this.key = key; }
    public String getPage() { return page; }
    public void setPage(String page) { this.page = page; }
    public String getData() { return data; }
    public void setData(String data) { this.data = data; }
}

package com.fooddelivery.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(nullable = false)
    private String fullName;

    @Email
    @NotBlank
    @Column(nullable = false, unique = true)
    private String email;

    @JsonIgnore
    @NotBlank
    @Column(nullable = false)
    private String password;

    private String phone;

    private String address;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    private String vehicleType;

    private String vehicleNumber;

    private Boolean available = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_approval_status", length = 16)
    private DeliveryApprovalStatus deliveryApprovalStatus;

    public User() {
    }

    public User(Long id, String fullName, String email, String password, String phone, String address,
                Role role, String vehicleType, String vehicleNumber, Boolean available) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.password = password;
        this.phone = phone;
        this.address = address;
        this.role = role;
        this.vehicleType = vehicleType;
        this.vehicleNumber = vehicleNumber;
        this.available = available;
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getPassword() {
        return password;
    }

    public String getPhone() {
        return phone;
    }

    public String getAddress() {
        return address;
    }

    public Role getRole() {
        return role;
    }

    public String getVehicleType() {
        return vehicleType;
    }

    public String getVehicleNumber() {
        return vehicleNumber;
    }

    public Boolean getAvailable() {
        return available;
    }

    public DeliveryApprovalStatus getDeliveryApprovalStatus() {
        return deliveryApprovalStatus;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public void setVehicleType(String vehicleType) {
        this.vehicleType = vehicleType;
    }

    public void setVehicleNumber(String vehicleNumber) {
        this.vehicleNumber = vehicleNumber;
    }

    public void setAvailable(Boolean available) {
        this.available = available;
    }

    public void setDeliveryApprovalStatus(DeliveryApprovalStatus deliveryApprovalStatus) {
        this.deliveryApprovalStatus = deliveryApprovalStatus;
    }
}

package com.fooddelivery.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

@Entity
@Table(name = "user_profile_media")
public class UserProfileMedia {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "avatar_id", length = 16)
    private String avatarId;

    @Lob
    @Column(name = "photo_data")
    private byte[] photoData;

    @Column(name = "photo_content_type", length = 32)
    private String photoContentType;

    @Column(name = "image_version", nullable = false)
    private long imageVersion;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getAvatarId() { return avatarId; }
    public void setAvatarId(String avatarId) { this.avatarId = avatarId; }
    public byte[] getPhotoData() { return photoData; }
    public void setPhotoData(byte[] photoData) { this.photoData = photoData; }
    public String getPhotoContentType() { return photoContentType; }
    public void setPhotoContentType(String photoContentType) { this.photoContentType = photoContentType; }
    public long getImageVersion() { return imageVersion; }
    public void setImageVersion(long imageVersion) { this.imageVersion = imageVersion; }
}

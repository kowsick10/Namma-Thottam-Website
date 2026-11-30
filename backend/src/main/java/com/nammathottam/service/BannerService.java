package com.nammathottam.service;

import com.nammathottam.dto.CatalogDtos.BannerRequest;
import com.nammathottam.dto.CatalogDtos.BannerResponse;
import com.nammathottam.entity.Banner;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.BannerRepository;
import com.nammathottam.util.DtoMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class BannerService {

    private final BannerRepository bannerRepository;
    private final FileStorageService fileStorageService;

    public BannerService(BannerRepository bannerRepository, FileStorageService fileStorageService) {
        this.bannerRepository = bannerRepository;
        this.fileStorageService = fileStorageService;
    }

    @Transactional(readOnly = true)
    public List<BannerResponse> listActive() {
        return bannerRepository.findByActiveTrueOrderByDisplayOrderAsc().stream().map(DtoMapper::toBanner).toList();
    }

    @Transactional(readOnly = true)
    public List<BannerResponse> listAll() {
        return bannerRepository.findAllByOrderByDisplayOrderAsc().stream().map(DtoMapper::toBanner).toList();
    }

    @Transactional
    public BannerResponse create(BannerRequest req) {
        Banner b = new Banner();
        apply(b, req);
        return DtoMapper.toBanner(bannerRepository.save(b));
    }

    @Transactional
    public BannerResponse update(Long id, BannerRequest req) {
        Banner b = require(id);
        String oldImage = b.getImageUrl();
        apply(b, req);
        if (oldImage != null && !oldImage.equals(b.getImageUrl())) {
            fileStorageService.deleteByUrl(oldImage);
        }
        return DtoMapper.toBanner(b);
    }

    @Transactional
    public void delete(Long id) {
        Banner b = require(id);
        fileStorageService.deleteByUrl(b.getImageUrl());
        bannerRepository.delete(b);
    }

    private Banner require(Long id) {
        return bannerRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Banner", id));
    }

    private static void apply(Banner b, BannerRequest req) {
        b.setTitle(req.title().trim());
        b.setSubtitle(req.subtitle());
        b.setImageUrl(req.imageUrl() == null || req.imageUrl().isBlank() ? null : req.imageUrl().trim());
        b.setLinkUrl(req.linkUrl());
        b.setBgColor(req.bgColor() == null || req.bgColor().isBlank() ? "#2e7d32" : req.bgColor());
        b.setDisplayOrder(req.displayOrder());
        b.setActive(req.active() == null || req.active());
    }
}

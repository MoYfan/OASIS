# OASIS

Multi-Modal Oblique-to-Aerial Synthesis via Latent Spatial Priors in VLMs

This homepage includes the main paper and supplementary PDFs, interactive 3D reconstructions, dataset examples, and experimental results.

## Publish on GitHub Pages

1. On GitHub, create a **Public** repository. You can select **Add a README file** when creating it so that the default branch is ready for uploads.
2. Open **Settings → Pages → Build and deployment** and choose **GitHub Actions** as the source. The workflow is already included in this project; you do not need to create another one or choose a starter workflow.
3. Extract the project package and open the folder containing `index.html`. In the repository's **Code** tab, select **Add file → Upload files**. Upload the files and subfolders **inside** this folder to the root of the default branch, preserving their structure. Do not upload the ZIP file or the enclosing project folder.
4. Include `index.html`, `README.md`, `.gitignore`, `.gitattributes`, and all of these folders:

   - `.github/` — contains `.github/workflows/pages.yml`; enable **Hidden items** in File Explorer if needed.
   - `assets/` — models, images, and other site assets.
   - `scripts/` — the site build script.
   - `paper-parts/` — three `.part` files and `sha256.txt` for the main paper.
   - `supp-parts/` — eight `.part` files and `sha256.txt` for the supplement.

   The package contains about 64 files, below GitHub's 100-file browser upload limit. Each file is at most 20 MiB, below the 25 MiB per-file browser upload limit. Wait for every file to finish uploading, then select **Commit changes** on the default branch. Do not upload `_site/` if you created it during local preview.
5. Open **Actions → Deploy OASIS homepage** and check that the build and deployment finish successfully. If no run starts, select **Run workflow**, choose the default branch, and run it manually. Only the repository's default branch is deployed.
6. Open the deployment URL shown by the successful run or under **Settings → Pages**. For a regular project repository, the address is `https://USERNAME.github.io/REPOSITORY/`. Check the **Paper PDF** and **Supplement PDF** buttons as well as the homepage.

The PDFs are split only to fit GitHub's browser upload limit. During the build, the workflow restores the original PDFs without any loss or recompression and verifies each file against its SHA-256 checksum. The published site serves them directly as `paper.pdf` and `supp.pdf`, including links to individual supplementary pages. All site assets use relative URLs.

## Local preview

From the repository root, run the following commands with Python 3.8 or newer.

```sh
python scripts/build.py
python -m http.server 8000 --directory _site
```

Open `http://localhost:8000/` in a browser. The build restores both PDFs and writes the complete site to `_site/`; keep that generated folder out of browser uploads.

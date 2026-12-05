
(() => {
  const mainInput = document.getElementById("mainImage");
  const tilesInput = document.getElementById("tileImages");
  const columnsInput = document.getElementById("columns");
  const qualityInput = document.getElementById("quality");
  const createBtn = document.getElementById("createBtn");
  const clearBtn = document.getElementById("clearBtn");
  const status = document.getElementById("status");
  const canvas = document.getElementById("result");
  const ctx = canvas.getContext("2d", {
    willReadFrequently: true
  });
  const download = document.getElementById("download");

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("画像を読み込めませんでした"));
      };

      img.src = url;
    });
  }

  function averageColor(img) {
    const c = document.createElement("canvas");
    const x = c.getContext("2d", {
      willReadFrequently: true
    });

    c.width = c.height = 12;
    x.drawImage(img, 0, 0, 12, 12);

    const d = x.getImageData(0, 0, 12, 12).data;
    let r = 0, g = 0, b = 0, n = 0;

    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }

    return [r / n, g / n, b / n];
  }

  const distance = (a, b) =>
    (a[0] - b[0]) ** 2 +
    (a[1] - b[1]) ** 2 +
    (a[2] - b[2]) ** 2;

  function cropDraw(target, img, x, y, w, h) {
    const scale = Math.max(
      w / img.width,
      h / img.height
    );

    const sw = w / scale;
    const sh = h / scale;
    const sx = (img.width - sw) / 2;
    const sy = (img.height - sh) / 2;

    target.drawImage(
      img, sx, sy, sw, sh, x, y, w, h
    );
  }

  createBtn.addEventListener("click", async () => {
    const mainFile = mainInput.files[0];
    const tileFiles = [...tilesInput.files];

    if (!mainFile) {
      status.textContent = "メイン写真を選んでください。";
      return;
    }

    if (tileFiles.length < 2) {
      status.textContent =
        "タイル用の写真を2枚以上選んでください。";
      return;
    }

    createBtn.disabled = true;
    download.hidden = true;

    try {
      status.textContent = "写真を読み込んでいます…";

      const [main, tiles] = await Promise.all([
        loadImage(mainFile),
        Promise.all(tileFiles.map(loadImage))
      ]);

      const cols = Number(columnsInput.value);
      const rows = Math.max(
        1,
        Math.round(cols * main.height / main.width)
      );

      const maxSide = Number(qualityInput.value);
      const cell = Math.max(8, Math.floor(maxSide / cols));

      canvas.width = cols * cell;
      canvas.height = rows * cell;

      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;

      const sctx = sample.getContext("2d", {
        willReadFrequently: true
      });

      cropDraw(sctx, main, 0, 0, cols, rows);

      const pixels = sctx.getImageData(
        0, 0, cols, rows
      ).data;

      const colors = tiles.map(averageColor);

      status.textContent =
        "モザイクアートを作成しています…";

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;

          const target = [
            pixels[i],
            pixels[i + 1],
            pixels[i + 2]
          ];

          let best = 0;
          let bestD = Infinity;

          for (let k = 0; k < colors.length; k++) {
            const d = distance(target, colors[k]);

            if (d < bestD) {
              bestD = d;
              best = k;
            }
          }

          cropDraw(
            ctx,
            tiles[best],
            x * cell,
            y * cell,
            cell,
            cell
          );
        }

        if (y % 10 === 0) {
          await new Promise(requestAnimationFrame);
        }
      }

      download.href = canvas.toDataURL("image/png");
      download.hidden = false;

      status.textContent =
        `完成しました！ ${cols}列 × ${rows}行です。保存ボタンを押してください。`;

    } catch (e) {
      status.textContent =
        "エラー：" + (e.message || "画像を作成できませんでした。");
    } finally {
      createBtn.disabled = false;
    }
  });

  
  // iPhone向け画像保存
  download.addEventListener("click", async (event) => {
    event.preventDefault();

    if (!download.href || download.hidden) {
      status.textContent =
        "先にモザイクアートを作成してください。";
      return;
    }

    try {
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("画像を作成できませんでした。"));
        }, "image/png");
      });

      const file = new File(
        [blob],
        "mosaic-art.png",
        { type: "image/png" }
      );

      if (
        navigator.canShare &&
        navigator.canShare({ files: [file] }) &&
        navigator.share
      ) {
        await navigator.share({
          files: [file],
          title: "モザイクアート"
        });

        status.textContent =
          "共有メニューから写真に保存してください。";
      } else {
        const url = URL.createObjectURL(blob);
        const win = window.open(url, "_blank");

        if (!win) {
          status.textContent =
            "画像を開けませんでした。Safariの設定を確認してください。";
        } else {
          status.textContent =
            "画像を開きました。長押しして写真に保存してください。";
        }
      }
    } catch (e) {
      if (e.name === "AbortError") {
        status.textContent = "保存をキャンセルしました。";
      } else {
        status.textContent =
          "保存エラー：" + e.message;
      }
    }
  });
    event.preventDefault();

    if (!download.href || download.hidden) {
      status.textContent =
        "先にモザイクアートを作成してください。";
      return;
    }

    const imageWindow = window.open(
      download.href,
      "_blank"
    );

    if (imageWindow) {
      status.textContent =
        "画像を別画面で開きました。画像を長押しして「写真に保存」を選んでください。";
    } else {
      status.textContent =
        "新しい画面を開けませんでした。Safariのポップアップ設定を確認してください。";
    }
  });

  clearBtn.addEventListener("click", () => {
    mainInput.value = "";
    tilesInput.value = "";
    columnsInput.value = "35";
    qualityInput.value = "2000";

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    canvas.width = 800;
    canvas.height = 600;

    download.hidden = true;
    download.href = "";

    status.textContent = "入力をリセットしました。";
  });
})();


document.addEventListener("DOMContentLoaded", () => {

  const input = document.getElementById("bloodImage");
  const form = document.getElementById("uploadForm");
  const resultTitle = document.getElementById("resultTitle");


  // ==========================================================
  // RESULT PAGE
  // ==========================================================

  if (resultTitle) {

    let data = null;

    try {
      data = JSON.parse(
        sessionStorage.getItem("smartcellUploadResult") || "null"
      );
    } catch (error) {
      console.error("Could not read analysis result:", error);
    }

    if (!data) {

      resultTitle.textContent = "No analysis report found";

      const msg = document.getElementById("resultMessage");

      if (msg) {
        msg.textContent =
          "Please upload an image to begin a new analysis.";
      }

      return;
    }

    resultTitle.textContent = "Image analysis complete";

    document.getElementById("resultModule").textContent =
      data.module || "Screening module";

    document.getElementById("resultFilename").textContent =
      "File: " + (data.filename || "Uploaded image");

    document.getElementById("candidateCount").textContent =
      data.candidate_count ?? 0;

    document.getElementById("imageDimensions").textContent =
      data.original_dimensions
        ? `${data.original_dimensions.width} × ${data.original_dimensions.height}`
        : "—";

    document.getElementById("maskPolarity").textContent =
      data.polarity || "—";

    const aiShort = {
      parasitized: "Parasitized",
      uninfected: "Uninfected",
      lymphoblast: "Lymphoblast",
      normal: "Normal",
      inconclusive: "Inconclusive"
    };

    document.getElementById("aiClassification").textContent =
      aiShort[data.prediction] || "Not generated";

    document.getElementById("resultMessage").textContent =
      data.message || "";

    document.getElementById("deepLearningStatus").textContent =
      data.deep_learning_status || "No model status supplied.";

    document.getElementById("methodDescription").textContent =
      data.method || "";


    // ----------------------------------------------------------
    // PDF REPORT DOWNLOAD BUTTON
    // ----------------------------------------------------------

    const reportButton =
      document.getElementById("downloadReport");

    const reportMessage =
      document.getElementById("reportMessage");

    if (reportButton && data.run_id) {

      reportButton.href =
        "/api/report/" + encodeURIComponent(data.run_id);

      reportButton.hidden = false;

      reportButton.addEventListener("click", async (event) => {

        event.preventDefault();

        const originalText = reportButton.textContent;

        reportButton.textContent = "Preparing PDF...";
        reportButton.style.pointerEvents = "none";

        if (reportMessage) {
          reportMessage.textContent =
            "Generating your analysis report...";
        }

        try {

          const response = await fetch(reportButton.href);

          if (!response.ok) {

            let errorMessage = "Could not generate the PDF report.";

            try {
              const errorData = await response.json();
              errorMessage = errorData.error || errorMessage;
            } catch (_) {}

            throw new Error(errorMessage);
          }

          const blob = await response.blob();

          const downloadUrl = URL.createObjectURL(blob);

          const downloadLink = document.createElement("a");

          downloadLink.href = downloadUrl;

          downloadLink.download =
            `SmartCell_Report_${data.run_id}.pdf`;

          document.body.appendChild(downloadLink);

          downloadLink.click();

          downloadLink.remove();

          URL.revokeObjectURL(downloadUrl);

          if (reportMessage) {
            reportMessage.textContent =
              "Your PDF report has been downloaded successfully.";
          }

        } catch (error) {

          console.error("PDF download failed:", error);

          if (reportMessage) {
            reportMessage.textContent =
              error.message || "PDF download failed.";
          }

        } finally {

          reportButton.textContent = originalText;
          reportButton.style.pointerEvents = "auto";

        }

      });

    } else if (reportMessage) {

      reportMessage.textContent =
        "Report ID is unavailable. Please upload and analyse the image again.";

    }


    // ----------------------------------------------------------
    // AI RESULT
    // ----------------------------------------------------------

    renderAiResult(data);


    // ----------------------------------------------------------
    // ANNOTATED IMAGE
    // ----------------------------------------------------------

    const annotated =
      document.getElementById("annotatedImage");

    if (data.annotated_image) {
      annotated.src = data.annotated_image;
    } else {
      annotated.alt = "No annotated image was returned.";
    }


    // ----------------------------------------------------------
    // CANDIDATE MEASUREMENTS TABLE
    // ----------------------------------------------------------

    const rows =
      document.getElementById("candidateRows");

    rows.replaceChildren();

    if (
      Array.isArray(data.candidates) &&
      data.candidates.length
    ) {

      data.candidates.forEach((candidate, index) => {

        const tr = document.createElement("tr");

        const values = [
          index + 1,
          Number(candidate.area || 0).toFixed(1),
          candidate.w ?? "—",
          candidate.h ?? "—",
          Number(candidate.aspect_ratio || 0).toFixed(2),
          Number(candidate.circularity || 0).toFixed(3)
        ];

        values.forEach(value => {

          const td = document.createElement("td");

          td.textContent = value;

          tr.appendChild(td);

        });

        rows.appendChild(tr);

      });

    } else {

      const tr = document.createElement("tr");
      const td = document.createElement("td");

      td.colSpan = 6;

      td.textContent =
        "No regions passed the candidate filters for this image.";

      tr.appendChild(td);

      rows.appendChild(tr);

    }

    return;

  }


  // ==========================================================
  // UPLOAD PAGE
  // ==========================================================

  if (!input || !form) {
    return;
  }

  const moduleSelect =
    document.getElementById("screeningType");

  const previewContainer =
    document.getElementById("previewContainer");

  const preview =
    document.getElementById("imagePreview");

  const fileName =
    document.getElementById("fileName");

  const fileSize =
    document.getElementById("fileSize");

  const message =
    document.getElementById("uploadMessage");

  const removeButton =
    document.getElementById("removeImage");

  const submitButton =
    document.getElementById("submitButton");

  const maxSize = 10 * 1024 * 1024;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/bmp",
    "image/tiff"
  ];

  let previewUrl = null;


  // ----------------------------------------------------------
  // CLEAR IMAGE PREVIEW
  // ----------------------------------------------------------

  function clearPreview() {

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    previewUrl = null;

    preview.removeAttribute("src");

    previewContainer.hidden = true;

    fileName.textContent = "";
    fileSize.textContent = "";

  }


  // ----------------------------------------------------------
  // IMAGE SELECTION
  // ----------------------------------------------------------

  input.addEventListener("change", () => {

    message.textContent = "";

    clearPreview();

    const file = input.files[0];

    if (!file) {
      return;
    }

    const validType =
      allowedTypes.includes(file.type) ||
      /\.(jpe?g|png|webp|bmp|tiff?)$/i.test(file.name);

    if (!validType) {

      message.textContent =
        "Please select a JPG, PNG, WEBP, BMP or TIFF image.";

      input.value = "";

      return;
    }

    if (file.size > maxSize) {

      message.textContent =
        "The image must be smaller than 10 MB.";

      input.value = "";

      return;
    }

    previewUrl = URL.createObjectURL(file);

    preview.src = previewUrl;

    fileName.textContent = file.name;

    fileSize.textContent =
      `${(file.size / 1024).toFixed(1)} KB`;

    previewContainer.hidden = false;

    message.textContent =
      "Image selected. The server will check whether it passes the preliminary microscopy image validation.";

  });


  // ----------------------------------------------------------
  // REMOVE IMAGE
  // ----------------------------------------------------------

  if (removeButton) {

    removeButton.addEventListener("click", () => {

      clearPreview();

      input.value = "";

      message.textContent = "Image removed.";

    });

  }


  // ----------------------------------------------------------
  // SUBMIT IMAGE FOR ANALYSIS
  // ----------------------------------------------------------

  form.addEventListener("submit", async event => {

    event.preventDefault();

    message.textContent = "";

    if (!moduleSelect.value) {

      message.textContent =
        "Please select a screening module.";

      moduleSelect.focus();

      return;
    }

    if (!input.files.length) {

      message.textContent =
        "Please select a microscopy image.";

      input.focus();

      return;
    }

    const body = new FormData(form);

    submitButton.disabled = true;

    submitButton.textContent = "Analyzing sample…";

    message.textContent =
      "Uploading image, checking microscopy content and processing the sample. Please wait.";

    try {

      const response = await fetch(
        "/api/predict",
        {
          method: "POST",
          body: body
        }
      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(
          data.error || "Analysis failed."
        );

      }

      sessionStorage.setItem(
        "smartcellUploadResult",
        JSON.stringify(data)
      );

      window.location.href = "/result";

    } catch (error) {

      console.error("Image analysis failed:", error);

      message.textContent =
        error.message || "Something went wrong.";

      submitButton.disabled = false;

      submitButton.innerHTML =
        'Analyze sample <span>→</span>';

    }

  });

});


// ==========================================================
// AI RESULT DISPLAY
// ==========================================================

function renderAiResult(data) {

  const ai = data.ai_result;

  const detail =
    document.getElementById("disclaimerDetail");

  if (detail) {
    detail.textContent = data.medical_notice || "";
  }

  if (!ai) {
    return;
  }

  document.getElementById("aiResultCard").hidden = false;

  document.getElementById("aiHeadline").textContent =
    ai.prediction_label || "";

  document.getElementById("aiConfidence").textContent =
    ai.prediction === "inconclusive"
      ? "—"
      : `${Number(data.confidence).toFixed(2)}%`;

  document.getElementById("aiCells").textContent =
    ai.cells_analysed ?? "—";

  document.getElementById("aiFlagged").textContent =
    ai.cells_flagged ?? "—";

  const isMalaria = ai.disease === "malaria";

  document.getElementById("aiExtraLabel").textContent =
    isMalaria
      ? "Parasitemia (est.)"
      : "Input mode";

  document.getElementById("aiExtra").textContent =
    isMalaria
      ? (
          ai.parasitemia_percent == null
            ? "N/A"
            : `${Number(ai.parasitemia_percent).toFixed(2)}%`
        )
      : String(ai.input_mode || "—").replace(/_/g, " ");

  document.getElementById("aiModels").textContent =
    `Detector: ${ai.models.detector} · Classifier: ${ai.models.classifier}`;


  // PIPELINE STEPS

  const timing = data.processing_time || {};

  const steps = [

    "Image uploaded and previewed",

    `OpenCV preprocessing (${timing.opencv_seconds ?? "?"} s)`,

    `${data.candidate_count ?? 0} candidate regions detected`,

    `AI screening (${timing.ai_seconds ?? "?"} s)`,

    "Result: " + (ai.prediction_label || ""),

    `Confidence: ${
      ai.prediction === "inconclusive"
        ? "n/a"
        : Number(data.confidence).toFixed(2) + "%"
    }`,

    "Research disclaimer shown below"

  ];

  const list =
    document.getElementById("pipelineSteps");

  list.replaceChildren();

  steps.forEach(stepText => {

    const li = document.createElement("li");

    li.textContent = stepText;

    list.appendChild(li);

  });


  // AI ANNOTATED IMAGE

  if (data.ai_annotated_image) {

    document.getElementById("aiAnnotatedImage").src =
      data.ai_annotated_image;

    document.getElementById("aiImageCard").hidden =
      false;

  }

}

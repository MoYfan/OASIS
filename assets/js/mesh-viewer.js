"use strict";

(() => {
  const T = window.Oasis3D;
  // Script transport also works when the supplement is opened directly from disk.
  const pending = new Map();
  function readScript(key, src) {
    if (pending.has(key)) return pending.get(key).promise;
    const script = document.createElement("script");
    let resolveData, rejectData;
    const promise = new Promise((resolve, reject) => {
      resolveData = resolve;
      rejectData = reject;
    }).finally(() => {
      script.remove();
      pending.delete(key);
    });
    pending.set(key, {promise, resolve:resolveData});
    script.src = src;
    script.onerror = () => rejectData(new Error("Asset unavailable"));
    document.body.append(script);
    return promise;
  }
  window.oasisMeshData = (key, data) => pending.get(key)?.resolve(data);
  window.oasisOfflineGLB = (id, data) => pending.get("city-" + id)?.resolve(data);
  function bytes(encoded) {
    const str = atob(encoded);
    const result = new Uint8Array(str.length);
    for (let i = 0; i < result.length; i++) result[i] = str.charCodeAt(i);
    return result;
  }
  async function cityBytes(id, signal) {
    const path = "assets/citycraft/" + id;
    if (location.protocol !== "file:") {
      const response = await fetch(path + ".glb", {signal});
      if (!response.ok) throw new Error("GLB unavailable");
      return response.arrayBuffer();
    }
    const encoded = await readScript("city-" + id, path + ".offline.js");
    signal.throwIfAborted();
    const stream = new Blob([bytes(encoded)]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }
  function rgbMesh(data) {
    const [positionsData, indexWidth, indicesData, orientation, initialZoom = 1] = data;
    const positions = new Int16Array(bytes(positionsData).buffer);
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.BufferAttribute(Float32Array.from(positions, x => x/30000), 3));
    const IndexArray = indexWidth === 2 ? Uint16Array : Uint32Array;
    const indices = new IndexArray(bytes(indicesData).buffer);
    // Compact assets store successive index differences. Older assets store absolute indices.
    if (typeof indexWidth === "number") {
      for (let i = 1; i < indices.length; i++) indices[i] += indices[i-1];
    }
    geom.setIndex(new T.BufferAttribute(indices, 1));
    const mesh = new T.Mesh(geom, new T.MeshStandardMaterial({color:0xb8c5c1, roughness:0.9, side:2, flatShading:true}));
    // Some source meshes have a tilted ground plane. Their asset records the display orientation.
    if (orientation) mesh.quaternion.fromArray(orientation).normalize();
    mesh.userData.initialZoom = initialZoom;
    return mesh;
  }
  function dispose(object) {
    const textures = new Set(), materials = new Set(), geometries = new Set();
    object.traverse(child => {
      if (!child.isMesh) return;
      geometries.add(child.geometry);
      for (const material of [].concat(child.material)) {
        materials.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      }
    });
    for (const tex of textures) { tex.dispose(); tex.source.data?.close?.(); }
    for (const mat of materials) mat.dispose();
    for (const geom of geometries) geom.dispose();
  }

  window.createOasisViewer = (card, kind) => {
    const canvas = card.querySelector("canvas"), viewport = card.querySelector(".viewport");
    const message = card.querySelector(".mesh-message"), reset = card.querySelector(".reset-view");
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,0.01,12);
    scene.add(new T.HemisphereLight(0xffffff,0xb3c1c3,1.85));
    const sun = new T.DirectionalLight(0xfff5e5,2.15);
    sun.position.set(-2.8,4.2,2.6); scene.add(sun);

    let renderer, object, request, sceneId, pointer, state = "idle";
    let yaw, pitch, zoom;
    function setState(value, text) {
      state = viewport.dataset.state = value;
      message.textContent = text;
      reset.disabled = value !== "ready" && value !== "error";
      reset.textContent = value === "error" ? "Retry" : "Reset view";
      canvas.tabIndex = value === "ready" ? 0 : -1;
    }
    function render() {
      if (!renderer || renderer.getContext().isContextLost()) return;
      const w = Math.max(1, viewport.clientWidth), h = Math.max(1, viewport.clientHeight);
      renderer.setSize(w, h, false);
      const aspect = w/h;
      camera.left = -Math.max(1,aspect); camera.right = -camera.left;
      camera.top = Math.max(1,1/aspect); camera.bottom = -camera.top;
      camera.zoom = zoom;
      // Orient the camera explicitly so the view stays stable directly over the model.
      camera.rotation.set(-pitch, yaw, 0, "YXZ");
      camera.position.set(0, 0, 3).applyQuaternion(camera.quaternion);
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
    function resetView() { yaw = 0; pitch = Math.PI / 2; zoom = object?.userData.initialZoom ?? 1; render(); }
    function ensureRenderer() {
      if (renderer) return;
      renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = T.SRGBColorSpace;
    }
    function removeCurrent() {
      if (!object) return;
      scene.remove(object); dispose(object); object = null; render();
    }
    async function load(id, force = false) {
      if (!force && id === sceneId) return;
      sceneId = id;
      request?.abort();
      const controller = request = new AbortController();
      removeCurrent();
      setState("loading","Loading geometry…");
      try {
        ensureRenderer();
        let loaded;
        if (kind === "citycraft") {
          const buffer = await cityBytes(id, controller.signal);
          controller.signal.throwIfAborted();
          loaded = (await new T.GLTFLoader().parseAsync(buffer,"")).scene;
        } else {
          const key = id + "-" + kind;
          const mesh = await readScript(key,"assets/meshes/" + key + ".js");
          controller.signal.throwIfAborted();
          loaded = rgbMesh(mesh);
        }
        if (controller.signal.aborted) { dispose(loaded); return; }
        const bounds = new T.Box3().setFromObject(loaded);
        const extent = bounds.getSize(new T.Vector3());
        const scale = 1.66/Math.max(extent.x,extent.y,extent.z);
        loaded.position.sub(bounds.getCenter(new T.Vector3())).multiplyScalar(scale);
        loaded.scale.multiplyScalar(scale);
        object = loaded; scene.add(object); resetView(); setState("ready","");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.warn("3D preview",id,kind,error);
          setState("error", renderer ? "The model could not load." : "WebGL 2 is required for the interactive view.");
        }
      }
    }
    reset.onclick = () => state === "error" ? load(sceneId,true) : resetView();
    function rotate(dx,dy) {
      yaw -= dx; pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + dy)); render();
    }
    function magnify(factor) { zoom = Math.max(0.4,Math.min(5,zoom*factor)); render(); }
    canvas.onpointerdown = event => {
      if (!object || pointer) return;
      pointer = [event.pointerId,event.clientX,event.clientY]; canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = event => {
      if (!pointer || event.pointerId !== pointer[0]) return;
      rotate((event.clientX-pointer[1])*.009,(event.clientY-pointer[2])*.009);
      pointer = [event.pointerId,event.clientX,event.clientY];
    };
    canvas.onlostpointercapture = () => { pointer = null; };
    canvas.addEventListener("wheel",event => {
      if (!object) return;
      event.preventDefault(); magnify(Math.exp(-event.deltaY*.001));
    },{passive:false});
    canvas.onkeydown = event => {
      if (!object) return;
      const actions = {ArrowLeft:()=>rotate(-.12,0),ArrowRight:()=>rotate(.12,0),ArrowUp:()=>rotate(0,.12),ArrowDown:()=>rotate(0,-.12),"+":()=>magnify(1.15),"=":()=>magnify(1.15),"-":()=>magnify(1/1.15),Home:resetView};
      if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
    };
    canvas.addEventListener("webglcontextlost",event => { event.preventDefault(); setState("loading","Restoring the 3D view…"); });
    canvas.addEventListener("webglcontextrestored",() => {
      requestAnimationFrame(() => load(sceneId,true));
    });
    new ResizeObserver(render).observe(viewport);
    resetView(); return {load};
  };
})();

export function createFollowCamera(camera, playerMesh) {
  camera.position.set(0, 4.5, 9.0);
  camera.lookAt(0, 1.2, -6.0);
  return { updateCamera(dt, mesh, isNitro) {}, toggleCameraMode() {} };
}
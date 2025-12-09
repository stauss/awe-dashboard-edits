<template>
  <div class="large-number">
    <Transition name="fade">
      <template v-if="value === 'Loading…'">
        <div key="spinner" class="content-container">
          <svg
            class="spinner"
            width="24"
            height="24"
            stroke="#B5C7D9"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g>
              <circle cx="12" cy="12" r="9.5" fill="none" stroke-width="3" />
            </g>
          </svg>
        </div>
      </template>
      <template v-else>
        <div key="number" class="content-container">
          <span>{{ value }}</span>
        </div>
      </template>
    </Transition>
  </div>
</template>
  
<script setup>
defineProps({
  value: {
    type: [String, Number],
    required: true
  }
})
</script>

<style scoped>
.spinner {
  transform-origin: center;
  animation: spin 2s linear infinite;
}
.spinner circle {
  stroke-linecap: round;
  animation: dash 1.5s ease-in-out infinite;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateX(10%);
}
@keyframes spin {
  100% {
    transform: rotate(360deg);
  }
}
@keyframes dash {
  0% {
    stroke-dasharray: 0 150;
    stroke-dashoffset: 0;
  }
  47.5% {
    stroke-dasharray: 42 150;
    stroke-dashoffset: -16;
  }
  95%,
  100% {
    stroke-dasharray: 42 150;
    stroke-dashoffset: -59;
  }
}
.large-number {
  display: flex;
  justify-content: center;
  align-items: center;
}

.content-container {
    width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>

import * as React from "react";
import { ContextMenu, type ContextMenuAction, type ContextMenuHandle } from "@/components/fabricui/context-menu";
import { Slides } from "@/components/docs/slides";
import "./context-menu-demo.css";

// the original page's icons (Hugeicons, stroke rounded): each one's inner markup
const I = {
  open: "<path d=\"M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z\" /><path d=\"M15 14V12C15 10.5858 15 9.87868 14.5607 9.43934C14.1213 9 13.4142 9 12 9H10M14 10L9 15\" />",
  rename: "<path d=\"M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506\" /><path d=\"M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5\" />",
  duplicate: "<path d=\"M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z\" /><path d=\"M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5\" />",
  share: "<path d=\"M21 6.5C21 8.15685 19.6569 9.5 18 9.5C16.3431 9.5 15 8.15685 15 6.5C15 4.84315 16.3431 3.5 18 3.5C19.6569 3.5 21 4.84315 21 6.5Z\" /><path d=\"M9 12C9 13.6569 7.65685 15 6 15C4.34315 15 3 13.6569 3 12C3 10.3431 4.34315 9 6 9C7.65685 9 9 10.3431 9 12Z\" /><path d=\"M21 17.5C21 19.1569 19.6569 20.5 18 20.5C16.3431 20.5 15 19.1569 15 17.5C15 15.8431 16.3431 14.5 18 14.5C19.6569 14.5 21 15.8431 21 17.5Z\" /><path d=\"M8.72852 10.7495L15.2285 7.75M8.72852 13.25L15.2285 16.2495\" />",
  link: "<path d=\"M9.14339 10.691L9.35031 10.4841C11.329 8.50532 14.5372 8.50532 16.5159 10.4841C18.4947 12.4628 18.4947 15.671 16.5159 17.6497L13.6497 20.5159C11.671 22.4947 8.46279 22.4947 6.48405 20.5159C4.50532 18.5372 4.50532 15.329 6.48405 13.3503L6.9484 12.886\" /><path d=\"M17.0516 11.114L17.5159 10.6497C19.4947 8.67095 19.4947 5.46279 17.5159 3.48405C15.5372 1.50532 12.329 1.50532 10.3503 3.48405L7.48405 6.35031C5.50532 8.32904 5.50532 11.5372 7.48405 13.5159C9.46279 15.4947 12.671 15.4947 14.6497 13.5159L14.8566 13.309\" />",
  mail: "<path d=\"M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6\" /><path d=\"M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z\" />",
  hash: "<path d=\"M14 21L18 3\" /><path d=\"M6 21L10 3\" /><path d=\"M5 8H21\" /><path d=\"M3 16H19\" />",
  download: "<path d=\"M16.9504 12.1817C17.1981 12.814 16.5076 13.5726 15.1267 15.0899C13.6702 16.6902 12.9201 17.4904 12 17.5C11.0799 17.4904 10.3298 16.6902 8.87331 15.0899C7.49239 13.5726 6.80193 12.814 7.04964 12.1817C7.05868 12.1586 7.06851 12.1359 7.0791 12.1135C7.34928 11.542 8.24477 11.5029 10 11.5002V4.99998C10 4.53501 10 4.30253 10.0511 4.11179C10.1898 3.59414 10.5941 3.1898 11.1118 3.05111C11.3025 3 11.535 3 12 3C12.4649 3 12.6974 3 12.8882 3.05111C13.4058 3.1898 13.8102 3.59414 13.9489 4.11179C14 4.30253 14 4.53501 14 4.99998V11.5002C15.7552 11.5029 16.6507 11.542 16.9209 12.1135C16.9315 12.1359 16.9413 12.1586 16.9504 12.1817Z\" /><path d=\"M5.00006 21H19.0001\" />",
  trash: "<path d=\"M18.8516 16.3743L19.5 6H4.5L5.14839 16.3743C5.315 19.0401 5.39831 20.373 6.26426 21.1865C7.13021 22 8.46571 22 11.1367 22H12.8633C15.5343 22 16.8698 22 17.7357 21.1865C18.6017 20.373 18.685 19.0401 18.8516 16.3743Z\" /><path d=\"M16 6H21M16 6L15.3778 4.34082C15.0007 3.33524 14.8122 2.83245 14.4402 2.50292C14.3213 2.39765 14.1904 2.3069 14.0501 2.2326C13.6109 2 13.074 2 12 2C10.926 2 10.3891 2 9.9499 2.2326C9.8096 2.3069 9.67865 2.39765 9.55982 2.50292C9.18783 2.83245 8.99928 3.33524 8.62219 4.34082L8 6M16 6H8M3 6H8\" /><path d=\"M9.5 11V17M14.5 11V17\" />",
  folder: "<path d=\"M13.6656 6.49446H16C18.8284 6.49446 20.2426 6.49446 21.1213 7.37314C22 8.25182 22 9.66603 22 12.4945V14.5C22 17.3284 22 18.7426 21.1213 19.6213C20.2426 20.5 18.8284 20.5 16 20.5H8C5.17157 20.5 3.75736 20.5 2.87868 19.6213C2 18.7426 2 17.3284 2 14.5V8.99183C2 6.65409 2 5.48521 2.61604 4.67881C2.7778 4.46706 2.96706 4.2778 3.17881 4.11604C3.98521 3.5 5.15409 3.5 7.49183 3.5C8.16633 3.5 8.50358 3.5 8.81392 3.60442C8.8976 3.63257 8.97932 3.66623 9.05854 3.70518C9.35239 3.84965 9.59179 4.08719 10.0706 4.56227L10.8483 5.33389C11.4254 5.9066 11.714 6.19295 12.08 6.3437C12.446 6.49446 12.8525 6.49446 13.6656 6.49446Z\" />",
  paste: "<path d=\"M17.0235 3.03358L16.0689 2.77924C13.369 2.05986 12.019 1.70018 10.9555 2.31074C9.89196 2.9213 9.53023 4.26367 8.80678 6.94841L7.78366 10.7452C7.0602 13.4299 6.69848 14.7723 7.3125 15.8298C7.92652 16.8874 9.27651 17.247 11.9765 17.9664L12.9311 18.2208C15.631 18.9401 16.981 19.2998 18.0445 18.6893C19.108 18.0787 19.4698 16.7363 20.1932 14.0516L21.2163 10.2548C21.9398 7.57005 22.3015 6.22768 21.6875 5.17016C21.0735 4.11264 19.7235 3.75295 17.0235 3.03358Z\" /><path d=\"M16.8538 7.43306C16.8538 8.24714 16.1901 8.90709 15.3714 8.90709C14.5527 8.90709 13.889 8.24714 13.889 7.43306C13.889 6.61898 14.5527 5.95904 15.3714 5.95904C16.1901 5.95904 16.8538 6.61898 16.8538 7.43306Z\" /><path d=\"M12 20.9463L11.0477 21.2056C8.35403 21.9391 7.00722 22.3059 5.94619 21.6833C4.88517 21.0608 4.52429 19.6921 3.80253 16.9547L2.78182 13.0834C2.06006 10.346 1.69918 8.97731 2.31177 7.89904C2.84167 6.96631 4 7.00027 5.5 7.00015\" />",
  undo: "<path d=\"M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C8.66873 3 5.76018 4.80989 4.20404 7.5\" /><path d=\"M3 3V4.27816C3 6.47004 3 7.56599 3.70725 8.16512C4.4145 8.76425 5.49553 8.58408 7.6576 8.22373L9 8\" />",
  redo: "<path d=\"M12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C15.3313 3 18.2398 4.80989 19.796 7.5\" /><path d=\"M20.9991 3V4.27816C20.9991 6.47004 20.9991 7.56599 20.2918 8.16512C19.5846 8.76425 18.5036 8.58408 16.3415 8.22373L14.9991 8\" />",
  zoomin: "<path d=\"M17 17L21 21\" /><path d=\"M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z\" /><path d=\"M7.5 11L14.5 11M11 7.5V14.5\" />",
  zoomout: "<path d=\"M17 17L21 21\" /><path d=\"M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z\" /><path d=\"M7.5 11L14.5 11\" />",
  fit: "<path d=\"M9.13432 2.5C6.46805 2.56075 4.9107 2.81456 3.84664 3.87493C2.91537 4.80297 2.60406 6.10756 2.5 8.2M14.8657 2.5C17.532 2.56075 19.0893 2.81456 20.1534 3.87493C21.0846 4.80297 21.3959 6.10756 21.5 8.2M14.8657 21.5C17.532 21.4392 19.0893 21.1854 20.1534 20.1251C21.0846 19.197 21.3959 17.8924 21.5 15.8M9.13432 21.5C6.46805 21.4392 4.9107 21.1854 3.84664 20.1251C2.91537 19.197 2.60406 17.8924 2.5 15.8\" /><path d=\"M16 12C16 14.2091 14.2091 16 12 16C9.79086 16 8 14.2091 8 12C8 9.79086 9.79086 8 12 8C14.2091 8 16 9.79086 16 12Z\" />",
  grid: "<path d=\"M3.88884 9.66294C4.39329 10 5.09552 10 6.49998 10C7.90445 10 8.60668 10 9.11113 9.66294C9.32951 9.51702 9.51701 9.32952 9.66292 9.11114C9.99998 8.60669 9.99998 7.90446 9.99998 6.5C9.99998 5.09554 9.99998 4.39331 9.66292 3.88886C9.51701 3.67048 9.32951 3.48298 9.11113 3.33706C8.60668 3 7.90445 3 6.49998 3C5.09552 3 4.39329 3 3.88884 3.33706C3.67046 3.48298 3.48296 3.67048 3.33705 3.88886C2.99998 4.39331 2.99998 5.09554 2.99998 6.5C2.99998 7.90446 2.99998 8.60669 3.33705 9.11114C3.48296 9.32952 3.67046 9.51702 3.88884 9.66294Z\" /><path d=\"M14.8888 9.66294C15.3933 10 16.0955 10 17.5 10C18.9044 10 19.6067 10 20.1111 9.66294C20.3295 9.51702 20.517 9.32952 20.6629 9.11114C21 8.60669 21 7.90446 21 6.5C21 5.09554 21 4.39331 20.6629 3.88886C20.517 3.67048 20.3295 3.48298 20.1111 3.33706C19.6067 3 18.9044 3 17.5 3C16.0955 3 15.3933 3 14.8888 3.33706C14.6705 3.48298 14.483 3.67048 14.337 3.88886C14 4.39331 14 5.09554 14 6.5C14 7.90446 14 8.60669 14.337 9.11114C14.483 9.32952 14.6705 9.51702 14.8888 9.66294Z\" /><path d=\"M3.88884 20.6629C4.39329 21 5.09552 21 6.49998 21C7.90445 21 8.60668 21 9.11113 20.6629C9.32951 20.517 9.51701 20.3295 9.66292 20.1111C9.99998 19.6067 9.99998 18.9045 9.99998 17.5C9.99998 16.0955 9.99998 15.3933 9.66292 14.8889C9.51701 14.6705 9.32951 14.483 9.11113 14.3371C8.60668 14 7.90445 14 6.49998 14C5.09552 14 4.39329 14 3.88884 14.3371C3.67046 14.483 3.48296 14.6705 3.33705 14.8889C2.99998 15.3933 2.99998 16.0955 2.99998 17.5C2.99998 18.9045 2.99998 19.6067 3.33705 20.1111C3.48296 20.3295 3.67046 20.517 3.88884 20.6629Z\" /><path d=\"M14.8888 20.6629C15.3933 21 16.0955 21 17.5 21C18.9044 21 19.6067 21 20.1111 20.6629C20.3295 20.517 20.517 20.3295 20.6629 20.1111C21 19.6067 21 18.9045 21 17.5C21 16.0955 21 15.3933 20.6629 14.8889C20.517 14.6705 20.3295 14.483 20.1111 14.3371C19.6067 14 18.9044 14 17.5 14C16.0955 14 15.3933 14 14.8888 14.3371C14.6705 14.483 14.483 14.6705 14.337 14.8889C14 15.3933 14 16.0955 14 17.5C14 18.9045 14 19.6067 14.337 20.1111C14.483 20.3295 14.6705 20.517 14.8888 20.6629Z\" />",
  magnet: "<path d=\"M3.925 2.5H9.15C9.15 2.5 8.2 7.7 8.2 10.1C8.2 13.1 10.1 15.5 12 15.5C13.9 15.5 15.8 13.1 15.8 10.1C15.8 7.7 14.85 2.5 14.85 2.5H20.075C20.075 2.5 21.5 7.13842 21.5 11.5C21.5 17 17.7 21.5 12 21.5C6.3 21.5 2.5 17 2.5 11.5C2.5 7.13842 3.925 2.5 3.925 2.5Z\" /><path d=\"M2.97266 7.25H8.19766M15.7977 7.25L21.0227 7.25\" />",
  front: "<path d=\"M16.9784 8L19.2873 9.06064C21.0958 9.89137 22 10.3067 22 11C22 11.6933 21.0958 12.1086 19.2873 12.9394L14.3943 15.187C13.2144 15.729 12.6245 16 12 16C11.3755 16 10.7856 15.729 9.60573 15.187L4.7127 12.9394C2.90423 12.1086 2 11.6933 2 11C2 10.3067 2.90423 9.89137 4.7127 9.06064L7.02165 8\" /><path d=\"M12 2.5V10M15 5C14.4102 4.39316 12.8403 2 12 2C11.1597 2 9.58984 4.39316 9 5\" /><path d=\"M20.2327 15.5C21.4109 16.062 22 16.4405 22 17.0001C22 17.6934 21.0958 18.1087 19.2873 18.9395L14.3943 21.1871C13.2144 21.7291 12.6245 22.0001 12 22.0001C11.3755 22.0001 10.7856 21.7291 9.60573 21.1871L4.7127 18.9395C2.90423 18.1087 2 17.6934 2 17.0001C2 16.4405 2.58909 16.062 3.76727 15.5\" />",
  back: "<path d=\"M12 21.5V7M15 19C14.4102 19.6068 12.8403 22 12 22C11.1597 22 9.58984 19.6068 9 19\" /><path d=\"M20.2327 11.5C21.4109 12.062 22 12.4405 22 13.0001C22 13.6934 21.0958 14.1087 19.2873 14.9395L15.8901 16.5M3.76727 11.5C2.58909 12.062 2 12.4405 2 13.0001C2 13.6934 2.90423 14.1087 4.7127 14.9395L8.1099 16.5\" /><path d=\"M8.11012 10.5L4.7127 8.93936C2.90423 8.10863 2 7.69326 2 7C2 6.30674 2.90423 5.89137 4.7127 5.06064L9.60573 2.81298C10.7856 2.27099 11.3755 2 12 2C12.6245 2 13.2144 2.27099 14.3943 2.81298L19.2873 5.06064C21.0958 5.89137 22 6.30674 22 7C22 7.69326 21.0958 8.10863 19.2873 8.93937L15.8899 10.5\" />",
  group: "<path d=\"M6 4C6 5.10457 5.10457 6 4 6C2.89543 6 2 5.10457 2 4C2 2.89543 2.89543 2 4 2C5.10457 2 6 2.89543 6 4Z\" /><path d=\"M22 4C22 5.10457 21.1046 6 20 6C18.8954 6 18 5.10457 18 4C18 2.89543 18.8954 2 20 2C21.1046 2 22 2.89543 22 4Z\" /><path d=\"M22 20C22 21.1046 21.1046 22 20 22C18.8954 22 18 21.1046 18 20C18 18.8954 18.8954 18 20 18C21.1046 18 22 18.8954 22 20Z\" /><path d=\"M6 20C6 21.1046 5.10457 22 4 22C2.89543 22 2 21.1046 2 20C2 18.8954 2.89543 18 4 18C5.10457 18 6 18.8954 6 20Z\" /><path d=\"M20 6V18M18 20H6M18 4H6M4 6V18\" /><path d=\"M16.5 9C16.5 8.53406 16.5 8.30109 16.4239 8.11732C16.3224 7.87229 16.1277 7.67761 15.8827 7.57612C15.6989 7.5 15.4659 7.5 15 7.5H9C8.53406 7.5 8.30109 7.5 8.11732 7.57612C7.87229 7.67761 7.67761 7.87229 7.57612 8.11732C7.5 8.30109 7.5 8.53406 7.5 9C7.5 9.46594 7.5 9.69891 7.57612 9.88268C7.67761 10.1277 7.87229 10.3224 8.11732 10.4239C8.30109 10.5 8.53406 10.5 9 10.5H15C15.4659 10.5 15.6989 10.5 15.8827 10.4239C16.1277 10.3224 16.3224 10.1277 16.4239 9.88268C16.5 9.69891 16.5 9.46594 16.5 9Z\" /><path d=\"M16.5 15C16.5 14.5341 16.5 14.3011 16.4239 14.1173C16.3224 13.8723 16.1277 13.6776 15.8827 13.5761C15.6989 13.5 15.4659 13.5 15 13.5H9C8.53406 13.5 8.30109 13.5 8.11732 13.5761C7.87229 13.6776 7.67761 13.8723 7.57612 14.1173C7.5 14.3011 7.5 14.5341 7.5 15C7.5 15.4659 7.5 15.6989 7.57612 15.8827C7.67761 16.1277 7.87229 16.3224 8.11732 16.4239C8.30109 16.5 8.53406 16.5 9 16.5H15C15.4659 16.5 15.6989 16.5 15.8827 16.4239C16.1277 16.3224 16.3224 16.1277 16.4239 15.8827C16.5 15.6989 16.5 15.4659 16.5 15Z\" />",
  more: "<path d=\"M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18\" />",
  tick: "<path d=\"M5 14L8.5 17.5L19 6.5\" />",
  file: "<path d=\"M8 7L16 7\" /><path d=\"M8 11L12 11\" /><path d=\"M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z\" />",
  image: "<circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\" /><path d=\"M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z\" /><path d=\"M5 21C9.37246 15.775 14.2741 8.88406 21.4975 13.5424\" />",
  zip: "<path d=\"M4 22V9.45584C4 6.21082 4 4.58831 4.88607 3.48933C5.06508 3.26731 5.26731 3.06508 5.48933 2.88607C6.58831 2 8.21082 2 11.4558 2C12.1614 2 12.5141 2 12.8372 2.11401C12.9044 2.13772 12.9702 2.165 13.0345 2.19575C13.3436 2.34355 13.593 2.593 14.0919 3.09188L18.8284 7.82843C19.4065 8.40649 19.6955 8.69552 19.8478 9.06306C20 9.4306 20 9.83935 20 10.6569V14C20 17.7712 20 19.6569 18.8284 20.8284C17.8971 21.7598 16.5144 21.9508 14.0919 21.9899M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5\" /><path d=\"M7.5 5.5H7M10 7.5H9.5M7.5 9.5H7M10 11.5226H9.5M7.5 13.5H7\" /><path d=\"M11 22.0001V19C11 17.8954 10.1046 17 9 17C7.89543 17 7 17.8954 7 19V22.0001H11Z\" />",
  pdf: "<path d=\"M20 13V10.6569C20 9.83935 20 9.4306 19.8478 9.06306C19.6955 8.69552 19.4065 8.40649 18.8284 7.82843L14.0919 3.09188C13.593 2.593 13.3436 2.34355 13.0345 2.19575C12.9702 2.165 12.9044 2.13772 12.8372 2.11401C12.5141 2 12.1614 2 11.4558 2C8.21082 2 6.58831 2 5.48933 2.88607C5.26731 3.06508 5.06508 3.26731 4.88607 3.48933C4 4.58831 4 6.21082 4 9.45584V13M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5\" /><path d=\"M19.75 16H17.25C16.6977 16 16.25 16.4477 16.25 17V19M16.25 19V22M16.25 19H19.25M4.25 22V19.5M4.25 19.5V16H6C6.9665 16 7.75 16.7835 7.75 17.75C7.75 18.7165 6.9665 19.5 6 19.5H4.25ZM10.25 16H11.75C12.8546 16 13.75 16.8954 13.75 18V20C13.75 21.1046 12.8546 22 11.75 22H10.25V16Z\" />",
};

const Svg = ({ d }: { d: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;

const FILES = [
  { name: "Landing page.fig", meta: "4.2 MB · edited 2h ago", icon: I.file },
  { name: "Brand guidelines.pdf", meta: "12.8 MB · edited yesterday", icon: I.pdf },
  { name: "Hero shot.png", meta: "2.1 MB · edited Mon", icon: I.image },
  { name: "Icon set.zip", meta: "860 KB · edited Nov 21", icon: I.zip },
];

const FILE_ITEMS = [
  { id: "open", text: "Open", icon: I.open, kbd: "⌘ O" },
  { id: "rename", text: "Rename", icon: I.rename, kbd: "↵" },
  { id: "duplicate", text: "Duplicate", icon: I.duplicate, kbd: "⌘ D" },
  { id: "share", text: "Share", icon: I.share, items: [
    { id: "link", text: "Copy link", icon: I.link, kbd: "⌘ L" },
    { id: "email", text: "Email", icon: I.mail },
    { id: "slack", text: "Slack", icon: I.hash },
  ] },
  { id: "download", text: "Download", icon: I.download },
  { sep: true as const },
  { id: "trash", text: "Move to trash", icon: I.trash, kbd: "⌘ ⌫", danger: true },
];

const CANVAS_ITEMS = [
  { id: "paste", text: "Paste", icon: I.paste, kbd: "⌘ V", disabled: true },
  { id: "undo", text: "Undo", icon: I.undo, kbd: "⌘ Z", disabled: true },
  { sep: true as const },
  { id: "zoom", text: "Zoom", icon: I.zoomin, items: [
    { id: "zin", text: "Zoom in", icon: I.zoomin, kbd: "⌘ +" },
    { id: "zout", text: "Zoom out", icon: I.zoomout, kbd: "⌘ −" },
    { id: "fit", text: "Zoom to fit", icon: I.fit, kbd: "⇧ 1" },
  ] },
  { sep: true as const },
  { id: "grid", text: "Show grid", icon: I.grid, checked: true },
  { id: "snap", text: "Snap to grid", icon: I.magnet, checked: false },
];

const SHAPE_ITEMS = [
  { id: "copy", text: "Copy", icon: I.duplicate, kbd: "⌘ C" },
  { id: "rename", text: "Rename", icon: I.rename },
  { sep: true as const },
  { group: "Arrange" },
  { id: "front", text: "Bring to front", icon: I.front, kbd: "⌘ ]" },
  { id: "back", text: "Send to back", icon: I.back, kbd: "⌘ [" },
  { id: "group", text: "Group selection", icon: I.group, kbd: "⌘ G", disabled: true },
  { sep: true as const },
  { id: "delete", text: "Delete", icon: I.trash, kbd: "⌫", danger: true },
];

// the same two screens as the original Context menu page, with its script
export default function ContextMenuDemo() {
  const files = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLDivElement>(null);
  const layer = React.useRef<HTMLDivElement>(null);
  const canvasMenu = React.useRef<ContextMenuHandle | null>(null);
  const page = React.useRef({ zoom: 1, clip: null as string | null, original: null as HTMLElement | null });

  type LogBit = string | { bold: string };
  const say = (screen: HTMLElement | null, ...bits: LogBit[]) => {
    const log = screen!.closest(".cx-screen")!.querySelector("[data-log]")!;
    log.replaceChildren();
    for (const bit of bits) {
      if (typeof bit === "string") log.append(document.createTextNode(bit));
      else {
        const el = document.createElement("b");
        el.textContent = bit.bold;
        log.append(el);
      }
    }
  };

  /* ---------- 1. Files ---------- */
  const count = () => {
    const n = list.current!.querySelectorAll(".fl-row:not([data-leave])").length;
    files.current!.querySelector("[data-count]")!.textContent = `${n} file${n === 1 ? "" : "s"}`;
  };
  function addAfter(row: HTMLElement, name: string) {
    const copy = row.cloneNode(true) as HTMLElement;
    const file = copy.querySelector<HTMLElement>(".fl-file")!;
    file.dataset.name = name;
    file.removeAttribute("data-context");
    copy.querySelector(".fl-name")!.textContent = name;
    copy.querySelector(".fl-meta")!.textContent = file.querySelector(".fl-meta")!.textContent!.replace(/edited .*/, "just now");
    copy.setAttribute("data-enter", "");
    row.after(copy);
    void copy.offsetWidth;
    copy.removeAttribute("data-enter");
    count();
  }
  function remove(row: HTMLElement) {
    row.setAttribute("data-leave", "");
    row.querySelector(".fl-file")!.removeAttribute("tabindex");
    count();
    // gone from the DOM once it has closed (or at once, with reduced motion)
    const done = () => row.remove();
    row.addEventListener("transitionend", e => { if (e.target === row && e.propertyName === "grid-template-rows") done(); });
    setTimeout(done, 400);
  }
  function reset() {
    const listEl = list.current!;
    if (!page.current.original) return;
    listEl.replaceChildren(...Array.from(page.current.original.childNodes).map(n => n.cloneNode(true)));
    count();
    say(files.current, "Restored the files");
  }
  React.useEffect(() => { page.current.original = list.current!.cloneNode(true) as HTMLElement; }, []);

  const onFile = (it: ContextMenuAction, file: HTMLElement) => {
    const name = file.dataset.name!, row = file.closest<HTMLElement>(".fl-row")!;
    const base = name.replace(/(\.\w+)$/, ""), ext = (name.match(/\.\w+$/) || [""])[0];
    const words: Record<string, string> = { open: "Opened", rename: "Renaming", download: "Downloading", link: "Copied a link to", email: "Emailing", slack: "Shared to Slack:" };
    if (it.id === "duplicate") { addAfter(row, `${base} copy${ext}`); say(files.current, "Duplicated ", { bold: name }); }
    else if (it.id === "trash") {
      // keep keyboard focus in the list: on to the next file (or the one before)
      if (document.activeElement === file) (row.nextElementSibling || row.previousElementSibling)?.querySelector<HTMLElement>(".fl-file")?.focus();
      remove(row);
      say(files.current, "Moved ", { bold: name }, " to trash");
      if (!list.current!.querySelector(".fl-row:not([data-leave])")) setTimeout(reset, 900);   // never leave it empty
    }
    else say(files.current, `${words[it.id]} `, { bold: name });
  };

  /* ---------- 2. Canvas: one menu for the canvas, another for a shape ---------- */
  const setZoom = (z: number) => { page.current.zoom = Math.min(2, Math.max(0.5, z)); layer.current!.style.transform = `scale(${page.current.zoom})`; };
  const onCanvas = (it: ContextMenuAction) => {
    const cv = canvas.current!, p = page.current;
    if (it.id === "grid") { cv.toggleAttribute("data-grid", it.checked); say(cv, "Grid ", { bold: it.checked ? "on" : "off" }); }
    else if (it.id === "snap") say(cv, "Snap to grid ", { bold: it.checked ? "on" : "off" });
    else if (it.id === "zin") { setZoom(p.zoom * 1.25); say(cv, "Zoom ", { bold: `${Math.round(p.zoom * 100)}%` }); }
    else if (it.id === "zout") { setZoom(p.zoom / 1.25); say(cv, "Zoom ", { bold: `${Math.round(p.zoom * 100)}%` }); }
    else if (it.id === "fit") { setZoom(1); say(cv, "Zoom ", { bold: "to fit" }); }
    else if (it.id === "paste") {
      const s = cv.querySelector(`.shape[data-name="${p.clip}"]`);
      s?.removeAttribute("data-gone");
      say(cv, "Pasted ", { bold: p.clip! });
    }
    else if (it.id === "undo") {
      cv.querySelectorAll(".shape[data-gone]").forEach(s => s.removeAttribute("data-gone"));
      canvasMenu.current!.set("undo", { disabled: true });
      say(cv, "Undid ", { bold: "Delete" });
    }
  };
  const onShape = (it: ContextMenuAction, shape: HTMLElement) => {
    const cv = canvas.current!, name = shape.dataset.name!;
    if (it.id === "copy") { page.current.clip = name; canvasMenu.current!.set("paste", { disabled: false, text: `Paste ${name}` }); say(cv, "Copied ", { bold: name }); }
    // order is the stacking order: last is on top
    else if (it.id === "front") { layer.current!.append(shape); shape.focus({ preventScroll: true }); say(cv, { bold: name }, " brought to front"); }
    else if (it.id === "back") { layer.current!.prepend(shape); shape.focus({ preventScroll: true }); say(cv, { bold: name }, " sent to back"); }
    else if (it.id === "delete") {
      shape.setAttribute("data-gone", "");
      canvasMenu.current!.set("undo", { disabled: false, text: `Undo delete` });
      say(cv, "Deleted ", { bold: name }, ", right-click the canvas to undo");
    }
    else say(cv, "Renaming ", { bold: name });
  };

  /* ---------- dragging frames (snaps to the grid when Snap to grid is on) ---------- */
  React.useEffect(() => {
    const GRID = 16, OFF = 8;                         // the dots sit at 8 + 16n
    const snapping = () => canvasMenu.current!.items.find((i: ContextMenuAction) => i.id === "snap").checked;
    const ac = new AbortController();
    const lay = layer.current!;
    lay.querySelectorAll<HTMLElement>(".shape").forEach(shape => {
      shape.addEventListener("pointerdown", e => {
        if (e.button !== 0 || shape.hasAttribute("data-gone")) return;
        e.stopPropagation();                          // a drag here isn't a carousel swipe
        const zoom = page.current.zoom;
        const x0 = e.clientX, y0 = e.clientY, l0 = shape.offsetLeft, t0 = shape.offsetTop;
        let moved = false;
        shape.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => {
          const dx = (ev.clientX - x0) / zoom, dy = (ev.clientY - y0) / zoom;
          if (!moved && Math.hypot(dx, dy) < 3) return;   // a click, not a drag
          moved = true;
          shape.setAttribute("data-dragging", "");
          let l = l0 + dx, t = t0 + dy;
          if (snapping()) { l = OFF + Math.round((l - OFF) / GRID) * GRID; t = OFF + Math.round((t - OFF) / GRID) * GRID; }
          // stays on the canvas, name label included
          l = Math.min(lay.clientWidth - shape.offsetWidth, Math.max(0, l));
          t = Math.min(lay.clientHeight - shape.offsetHeight, Math.max(18, t));
          shape.style.left = l + "px";
          shape.style.top = t + "px";
        };
        const up = () => {
          shape.removeEventListener("pointermove", move);
          shape.removeEventListener("pointerup", up);
          shape.removeEventListener("pointercancel", up);
          shape.removeAttribute("data-dragging");
          if (moved) say(canvas.current, "Moved ", { bold: shape.dataset.name! });
        };
        shape.addEventListener("pointermove", move);
        shape.addEventListener("pointerup", up);
        shape.addEventListener("pointercancel", up);
      }, { signal: ac.signal });
    });
    return () => ac.abort();
  }, []);

  return (
    <Slides labels={["Files", "Canvas"]}>
      <div className="fui demo-context-menu cx-screen">
        <div className="fl" id="files" ref={files}>
          <div className="fl-head"><span className="fl-title"><Svg d={I.folder} />Q4 launch</span><span className="fl-count" data-count="">4 files</span></div>
          <ContextMenu label="File" items={FILE_ITEMS} selector=".fl-file" onSelect={onFile}>
            <div className="fl-list" ref={list}>
              {FILES.map(f => (
                <div className="fl-row" key={f.name}><div className="fl-file" tabIndex={0} data-name={f.name}><span className="fl-icon"><Svg d={f.icon} /></span><span className="fl-text"><span className="fl-name">{f.name}</span><span className="fl-meta">{f.meta}</span></span></div></div>
              ))}
            </div>
          </ContextMenu>
        </div>
        <p className="cx-hint" data-log="" aria-live="polite">Right-click a file, or focus one and press <kbd>⇧ F10</kbd></p>
      </div>
      <div className="fui demo-context-menu cx-screen">
        <ContextMenu label="Canvas" items={CANVAS_ITEMS} ignore=".shape:not([data-gone])" onSelect={onCanvas} menuRef={canvasMenu}>
          <ContextMenu label="Shape" items={SHAPE_ITEMS} selector=".shape:not([data-gone])" onSelect={onShape}>
            <div className="cv" id="canvas" tabIndex={0} aria-label="Canvas" data-grid="" ref={canvas}>
              <div className="cv__grid"></div>
              <div className="cv__layer" ref={layer}>
                <div className="shape shape--frame" tabIndex={0} data-name="Hero card" aria-label="Hero card"><span className="shape__name">Hero card</span></div>
                <div className="shape shape--orb" tabIndex={0} data-name="Circle" aria-label="Circle"><span className="shape__name">Circle</span></div>
              </div>
            </div>
          </ContextMenu>
        </ContextMenu>
        <p className="cx-hint" data-log="" aria-live="polite">Drag a frame to move it, or right-click it or the canvas</p>
      </div>
    </Slides>
  );
}
